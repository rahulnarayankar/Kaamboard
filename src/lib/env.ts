export const EXAMPLE_AUTH_SECRET = "replace-with-a-long-random-string";
const MINIMUM_SECRET_LENGTH = 32;

export function readEnv(name: string) {
  const value = process.env[name]?.trim() ?? "";

  if (
    (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
    (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
  ) {
    return value.slice(1, -1);
  }

  return value;
}

export function assertRuntimeEnv() {
  const secret = readEnv("AUTH_SECRET");

  if (!readEnv("APP_URL")) {
    throw new Error("APP_URL is not set.");
  }

  if (!readEnv("DATABASE_URL")) {
    throw new Error("DATABASE_URL is not set.");
  }

  if (secret === EXAMPLE_AUTH_SECRET || secret.length < MINIMUM_SECRET_LENGTH) {
    throw new Error(
      "AUTH_SECRET must be a long random string. The example value is refused.",
    );
  }
}
