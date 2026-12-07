import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { AuthError } from "@/lib/errors";
import { readEnv } from "@/lib/env";

type SafeImageType = "image/png" | "image/jpeg" | "image/gif" | "image/webp";

export function uploadDirectory() {
  return path.resolve(readEnv("UPLOAD_DIR") || "./data/uploads");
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

function resolveStoredPath(key: string) {
  if (!/^[a-f0-9]{32}$/.test(key)) {
    throw new AuthError("That file was not found.", 404);
  }

  const root = uploadDirectory();
  const full = path.resolve(root, key);

  if (full !== path.join(root, key)) {
    throw new AuthError("That file was not found.", 404);
  }

  return full;
}

export async function saveStoredFile(bytes: Buffer) {
  const key = randomBytes(16).toString("hex");
  const full = resolveStoredPath(key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes);
  return key;
}

export async function readStoredFile(key: string) {
  return readFile(resolveStoredPath(key));
}

export async function removeStoredFile(key: string) {
  await rm(resolveStoredPath(key), { force: true });
}
