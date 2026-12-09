import { createHash, createHmac, randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { AuthError } from "@/lib/errors";
import { readEnv } from "@/lib/env";

type SafeImageType = "image/png" | "image/jpeg" | "image/gif" | "image/webp";

type StorageDriver = {
  save(bytes: Buffer): Promise<string>;
  read(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
};

export function uploadDirectory() {
  const configured = readEnv("UPLOAD_DIR");

  if (configured) {
    return path.resolve(/* turbopackIgnore: true */ configured);
  }

  return path.join(/* turbopackIgnore: true */ process.cwd(), "data", "uploads");
}

export function maxUploadBytes() {
  const megabytes = Number(readEnv("MAX_UPLOAD_MB") || "20");
  const limit = Number.isFinite(megabytes) && megabytes > 0 ? megabytes : 20;
  return Math.floor(limit * 1024 * 1024);
}

export function safeImageType(bytes: Uint8Array): SafeImageType | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return "image/gif";
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export function contentDisposition(filename: string, inline: boolean) {
  const cleaned = filename.replace(/[^\w.\- ()]/g, "").slice(0, 180) || "download";
  return `${inline ? "inline" : "attachment"}; filename="${cleaned}"`;
}

function assertObjectKey(key: string) {
  if (!/^[a-f0-9]{32}$/.test(key)) {
    throw new AuthError("That file was not found.", 404);
  }
}

function localDriver(): StorageDriver {
  function resolveStoredPath(key: string) {
    assertObjectKey(key);
    const root = uploadDirectory();
    const full = path.resolve(/* turbopackIgnore: true */ root, key);
    const expected = path.join(/* turbopackIgnore: true */ root, key);

    if (full !== expected) {
      throw new AuthError("That file was not found.", 404);
    }

    return full;
  }

  return {
    async save(bytes) {
      const key = randomBytes(16).toString("hex");
      const full = resolveStoredPath(key);
      await mkdir(/* turbopackIgnore: true */ path.dirname(full), { recursive: true });
      await writeFile(/* turbopackIgnore: true */ full, bytes);
      return key;
    },
    async read(key) {
      return readFile(/* turbopackIgnore: true */ resolveStoredPath(key));
    },
    async remove(key) {
      await rm(/* turbopackIgnore: true */ resolveStoredPath(key), { force: true });
    },
  };
}

function s3Driver(): StorageDriver {
  const endpoint = readEnv("S3_ENDPOINT").replace(/\/$/, "");
  const bucket = readEnv("S3_BUCKET");
  const accessKey = readEnv("S3_ACCESS_KEY_ID");
  const secretKey = readEnv("S3_SECRET_ACCESS_KEY");
  const region = readEnv("S3_REGION") || "us-east-1";
  const forcePathStyle = readEnv("S3_FORCE_PATH_STYLE") !== "0";

  if (!endpoint || !bucket || !accessKey || !secretKey) {
    throw new Error("S3 storage requires S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY.");
  }

  function objectUrl(key: string) {
    assertObjectKey(key);

    if (forcePathStyle) {
      return `${endpoint}/${bucket}/${key}`;
    }

    const host = new URL(endpoint);
    return `${host.protocol}//${bucket}.${host.host}/${key}`;
  }

  async function signedFetch(method: string, key: string, body?: Buffer) {
    const url = new URL(objectUrl(key));
    const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
    const dateStamp = amzDate.slice(0, 8);
    const hashedPayload = body
      ? createHash("sha256").update(body).digest("hex")
      : "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
    const canonicalHeaders = `host:${url.host}\nx-amz-content-sha256:${hashedPayload}\nx-amz-date:${amzDate}\n`;
    const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
    const canonicalRequest = [
      method,
      url.pathname,
      "",
      canonicalHeaders,
      signedHeaders,
      hashedPayload,
    ].join("\n");
    const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      credentialScope,
      createHash("sha256").update(canonicalRequest).digest("hex"),
    ].join("\n");
    const signingKey = getSignatureKey(secretKey, dateStamp, region, "s3");
    const signature = createHmac("sha256", signingKey).update(stringToSign).digest("hex");
    const authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const response = await fetch(url, {
      method,
      headers: {
        host: url.host,
        "x-amz-content-sha256": hashedPayload,
        "x-amz-date": amzDate,
        authorization,
        ...(body ? { "content-length": String(body.length) } : {}),
      },
      body: body ? new Uint8Array(body) : undefined,
    });

    if (!response.ok && method !== "DELETE") {
      const detail = await response.text().catch(() => "");
      throw new Error(`S3 ${method} failed (${response.status}): ${detail.slice(0, 200)}`);
    }

    if (method === "GET") {
      return Buffer.from(await response.arrayBuffer());
    }

    return Buffer.alloc(0);
  }

  return {
    async save(bytes) {
      const key = randomBytes(16).toString("hex");
      await signedFetch("PUT", key, bytes);
      return key;
    },
    async read(key) {
      try {
        return await signedFetch("GET", key);
      } catch {
        throw new AuthError("That file was not found.", 404);
      }
    },
    async remove(key) {
      try {
        await signedFetch("DELETE", key);
      } catch {
        // Missing object is fine on delete.
      }
    },
  };
}

function getSignatureKey(key: string, dateStamp: string, regionName: string, serviceName: string) {
  const kDate = createHmac("sha256", `AWS4${key}`).update(dateStamp).digest();
  const kRegion = createHmac("sha256", kDate).update(regionName).digest();
  const kService = createHmac("sha256", kRegion).update(serviceName).digest();
  return createHmac("sha256", kService).update("aws4_request").digest();
}

let driver: StorageDriver | null = null;

function storageDriver(): StorageDriver {
  if (driver) {
    return driver;
  }

  const mode = (readEnv("STORAGE") || "local").toLowerCase();
  driver = mode === "s3" ? s3Driver() : localDriver();
  return driver;
}

/** Test helper — clears the cached driver after env changes. */
export function resetStorageDriver() {
  driver = null;
}

export async function saveStoredFile(bytes: Buffer) {
  return storageDriver().save(bytes);
}

export async function readStoredFile(key: string) {
  return storageDriver().read(key);
}

export async function removeStoredFile(key: string) {
  return storageDriver().remove(key);
}
