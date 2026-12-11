import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { env } from "../config/env.js";

const connectionString = env.DATABASE_URL;

export const prisma = connectionString
  ? new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
    })
  : (undefined as unknown as PrismaClient);

export async function pingDb() {
  if (!connectionString) return;
  await (prisma as unknown as { $queryRawUnsafe: (q: string) => Promise<unknown> }).$queryRawUnsafe(
    "SELECT 1",
  );
}
