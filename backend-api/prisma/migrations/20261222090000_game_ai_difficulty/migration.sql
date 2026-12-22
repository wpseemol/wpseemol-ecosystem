-- Schema had these without a migration (added via `db push`), so production never got them.
-- Idempotent: safe on databases that already have them.

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "AiDifficulty" AS ENUM ('easy', 'medium', 'hard');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable
ALTER TABLE "Game" ADD COLUMN IF NOT EXISTS "aiDifficulty" "AiDifficulty";
ALTER TABLE "Game" ADD COLUMN IF NOT EXISTS "moveHistory" VARCHAR(128) NOT NULL DEFAULT '[]';
