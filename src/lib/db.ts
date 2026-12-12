import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { readEnv } from "@/lib/env";

// Bump when User/model fields change so hot reload replaces a stale client.
const prismaSchemaVersion = 2;

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  clientId?: typeof PrismaClient;
  schemaVersion?: number;
  retiring?: Set<PrismaClient>;
};

export function createPrismaClient(connectionString = readEnv("DATABASE_URL")) {
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set.");
  }

  // pipeline lets one connection run the next query while the previous one is still
  // in flight. Without it, pg warns and will reject that pattern in pg 9.
  const adapter = new PrismaPg({ connectionString, pipeline: true });
  return new PrismaClient({ adapter });
}

function clientLooksFresh(client: PrismaClient) {
  return (
    typeof client.chatRoom?.upsert === "function" &&
    typeof client.mailOutbox?.create === "function" &&
    typeof client.rateLimitBucket?.findUnique === "function"
  );
}

function retireClient(client: PrismaClient) {
  const retiring = (globalForPrisma.retiring ??= new Set());
  if (retiring.has(client)) {
    return;
  }

  retiring.add(client);
  // Delay disconnect so in-flight requests (chat sync, dashboard) can finish.
  setTimeout(() => {
    void client.$disconnect().catch(() => undefined);
    retiring.delete(client);
  }, 10_000);
}

export function getPrisma() {
  const current = globalForPrisma.prisma;
  const sameClient = globalForPrisma.clientId === PrismaClient;
  const sameSchema = globalForPrisma.schemaVersion === prismaSchemaVersion;

  if (current && clientLooksFresh(current) && sameClient && sameSchema) {
    return current;
  }

  const next = createPrismaClient();
  globalForPrisma.prisma = next;
  globalForPrisma.clientId = PrismaClient;
  globalForPrisma.schemaVersion = prismaSchemaVersion;

  if (current) {
    retireClient(current);
  }

  return next;
}
