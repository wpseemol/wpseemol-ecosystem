import path from "node:path";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * Prisma SQLite absolute paths must use the `file:///abs` form.
 * Relative `file:./prisma/dev.db` is resolved from the sudoku package root.
 */
function resolveSqliteUrl(): string {
  const raw = process.env.DATABASE_URL?.trim() || "file:./prisma/dev.db";
  if (!raw.startsWith("file:")) return raw;

  let filePath = raw.slice("file:".length);
  // file:///home/... → /home/...
  if (filePath.startsWith("///")) filePath = filePath.slice(2);
  else if (filePath.startsWith("//")) filePath = filePath.slice(1);

  if (!filePath.startsWith("/")) {
    const root = process.cwd().endsWith(`${path.sep}sudoku`) || process.cwd().endsWith("/sudoku")
      ? process.cwd()
      : path.join(process.cwd(), "sudoku");
    filePath = path.resolve(root, filePath);
  }

  const url = `file://${filePath}`;
  if (process.env.NODE_ENV !== "test") {
    console.info("[sudoku-db]", { cwd: process.cwd(), raw, url });
  }
  return url;
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: { db: { url: resolveSqliteUrl() } },
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
