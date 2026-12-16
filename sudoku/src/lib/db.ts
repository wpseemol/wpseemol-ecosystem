import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@/generated/prisma";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** Prefer the real migrated DB under prisma/; never fall back to a stray ./dev.db. */
function resolveSqliteUrl(): string {
  const candidates = [
    path.join(process.cwd(), "prisma", "dev.db"),
    path.join(process.cwd(), "sudoku", "prisma", "dev.db"),
  ];

  const existing = candidates.find((p) => fs.existsSync(p));
  const filePath = existing ?? candidates[0];
  const url = `file://${filePath}`;

  if (process.env.SUDOKU_DEBUG_DB === "1") {
    console.info("[sudoku-db]", { cwd: process.cwd(), url });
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
