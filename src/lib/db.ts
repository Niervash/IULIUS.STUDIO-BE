import { PrismaClient } from "@prisma/client";
import { DATABASE_URL } from "../config/index.js";

if (!DATABASE_URL) {
  throw new Error(
    "DATABASE_URL belum diatur. Salin .env.example menjadi .env atau atur environment PostgreSQL.",
  );
}

export const prisma = new PrismaClient();

export type TransactionClient = Parameters<
  Parameters<PrismaClient["$transaction"]>[0]
>[0];

export function withTransaction<T>(
  fn: (tx: TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => fn(tx));
}

export async function closeDb(): Promise<void> {
  await prisma.$disconnect();
}
