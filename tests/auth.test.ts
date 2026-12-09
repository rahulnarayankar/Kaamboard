import { afterEach, describe, expect, it } from "vitest";
import { EXAMPLE_AUTH_SECRET, assertRuntimeEnv } from "@/lib/env";
import { assertSameOrigin } from "@/lib/origin";
import { canRegister } from "@/lib/permissions";
import {
  assertLoginAllowed,
  clearLoginFailures,
  clientAddress,
  loginRateKey,
  recordLoginFailure,
  resetLoginRateLimit,
} from "@/lib/rate-limit";
import { hashSessionToken } from "@/lib/session-token";

const originalEnv = {
  APP_URL: process.env.APP_URL,
  DATABASE_URL: process.env.DATABASE_URL,
  AUTH_SECRET: process.env.AUTH_SECRET,
};

afterEach(() => {
  process.env.APP_URL = originalEnv.APP_URL;
  process.env.DATABASE_URL = originalEnv.DATABASE_URL;
  process.env.AUTH_SECRET = originalEnv.AUTH_SECRET;
  resetLoginRateLimit();
});

describe("runtime environment", () => {
  it("refuses the example secret", () => {
    process.env.APP_URL = "http://localhost:3000";
    process.env.DATABASE_URL = "postgresql://work:work@localhost:5432/kaamboard";
    process.env.AUTH_SECRET = EXAMPLE_AUTH_SECRET;

    expect(() => assertRuntimeEnv()).toThrow(/example value is refused/);
  });

  it("accepts a long secret and ignores env-file quotes", () => {
    process.env.APP_URL = '"http://localhost:3000"';
    process.env.DATABASE_URL = '"postgresql://work:work@localhost:5432/kaamboard"';
    process.env.AUTH_SECRET = `"${"a".repeat(32)}"`;

    expect(() => assertRuntimeEnv()).not.toThrow();
  });

  it("refuses the example secret when the env file keeps the quotes", () => {
    process.env.APP_URL = '"http://localhost:3000"';
    process.env.DATABASE_URL = '"postgresql://work:work@localhost:5432/kaamboard"';
    process.env.AUTH_SECRET = `"${EXAMPLE_AUTH_SECRET}"`;

    expect(() => assertRuntimeEnv()).toThrow(/example value is refused/);
  });

  it("accepts a long secret", () => {
    process.env.APP_URL = "http://localhost:3000";
    process.env.DATABASE_URL = "postgresql://work:work@localhost:5432/kaamboard";
    process.env.AUTH_SECRET = "a".repeat(32);

    expect(() => assertRuntimeEnv()).not.toThrow();
  });
});

describe("registration permission", () => {
  it("allows only the first account", () => {
    expect(canRegister(0)).toBe(true);
    expect(canRegister(1)).toBe(false);
    expect(canRegister(2)).toBe(false);
  });
});

describe("request origin", () => {
  it("accepts the configured origin and rejects any other", () => {
    process.env.APP_URL = "http://localhost:3000";
    const allowed = new Request("http://localhost:3000/api/auth/login", {
      headers: { origin: "http://localhost:3000" },
    });
    const rejected = new Request("http://localhost:3000/api/auth/login", {
      headers: { origin: "http://evil.example" },
    });

    expect(() => assertSameOrigin(allowed)).not.toThrow();
    expect(() => assertSameOrigin(rejected)).toThrow(/origin was rejected/);
  });
});

describe("login rate limit", () => {
  it("blocks the sixth failure for the same address and email", async () => {
    const key = loginRateKey("127.0.0.1", "owner@example.com");

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await assertLoginAllowed(key);
      await recordLoginFailure(key);
    }

    await expect(assertLoginAllowed(key)).rejects.toThrow(/Too many sign-in attempts/);
    await clearLoginFailures(key);
    await expect(assertLoginAllowed(key)).resolves.toBeUndefined();
  });

  it("ignores forwarded addresses unless TRUST_PROXY is enabled", () => {
    const previous = process.env.TRUST_PROXY;
    process.env.TRUST_PROXY = "";
    const request = new Request("http://localhost:3000/api/auth/login", {
      headers: { "x-forwarded-for": "203.0.113.9" },
    });
    expect(clientAddress(request)).toBe("direct");
    process.env.TRUST_PROXY = "1";
    expect(clientAddress(request)).toBe("203.0.113.9");
    process.env.TRUST_PROXY = previous;
  });
});

describe("session token", () => {
  it("stores a hash that is not the token", () => {
    process.env.AUTH_SECRET = "a".repeat(32);
    const token = "session-token";
    const hash = hashSessionToken(token);

    expect(hash).not.toBe(token);
    expect(hash).toBe(hashSessionToken(token));
    process.env.AUTH_SECRET = "b".repeat(32);
    expect(hashSessionToken(token)).not.toBe(hash);
  });
});
