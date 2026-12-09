import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { readEnv } from "@/lib/env";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  clientId?: typeof PrismaClient;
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

export function getPrisma() {
  const current = globalForPrisma.prisma;

  if (!current || !clientLooksFresh(current) || globalForPrisma.clientId !== PrismaClient) {
    globalForPrisma.prisma = createPrismaClient();
    globalForPrisma.clientId = PrismaClient;

    if (current) {
      void current.$disconnect().catch(() => undefined);
    }
  }

  return globalForPrisma.prisma!;
}
