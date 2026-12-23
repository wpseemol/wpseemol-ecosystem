-- Add `sudoku` to AppLevel enum
ALTER TYPE "AppLevel" ADD VALUE IF NOT EXISTS 'sudoku';

-- Sudoku enums
DO $$ BEGIN
  CREATE TYPE "SudokuDifficulty" AS ENUM ('easy', 'medium', 'hard');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "SudokuGameStatus" AS ENUM ('active', 'solved', 'disqualified', 'abandoned');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- User & Ad columns for Sudoku rules + Winner Ad expiry
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "sudokuRulesSeenAt" TIMESTAMP(3);
ALTER TABLE "Ad" ADD COLUMN IF NOT EXISTS "ownerUserId" TEXT;
ALTER TABLE "Ad" ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "Ad_expiresAt_idx" ON "Ad"("expiresAt");

DO $$ BEGIN
  ALTER TABLE "Ad" ADD CONSTRAINT "Ad_ownerUserId_fkey"
    FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Verified puzzle bank tables (Easy, Medium, Hard)
CREATE TABLE IF NOT EXISTS "SudokuEasyPuzzle" (
  "id" TEXT NOT NULL,
  "patternHash" VARCHAR(40) NOT NULL,
  "initialGrid" VARCHAR(81) NOT NULL,
  "solutionGrid" VARCHAR(81) NOT NULL,
  "clueCount" INTEGER NOT NULL,
  "challengeRating" INTEGER NOT NULL DEFAULT 1,
  "algorithmVerified" BOOLEAN NOT NULL DEFAULT true,
  "firstSolverId" TEXT,
  "firstSolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SudokuEasyPuzzle_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "SudokuEasyPuzzle_patternHash_key" ON "SudokuEasyPuzzle"("patternHash");
CREATE INDEX IF NOT EXISTS "SudokuEasyPuzzle_firstSolverId_idx" ON "SudokuEasyPuzzle"("firstSolverId");
CREATE INDEX IF NOT EXISTS "SudokuEasyPuzzle_createdAt_idx" ON "SudokuEasyPuzzle"("createdAt");

CREATE TABLE IF NOT EXISTS "SudokuMediumPuzzle" (
  "id" TEXT NOT NULL,
  "patternHash" VARCHAR(40) NOT NULL,
  "initialGrid" VARCHAR(81) NOT NULL,
  "solutionGrid" VARCHAR(81) NOT NULL,
  "clueCount" INTEGER NOT NULL,
  "challengeRating" INTEGER NOT NULL DEFAULT 2,
  "algorithmVerified" BOOLEAN NOT NULL DEFAULT true,
  "firstSolverId" TEXT,
  "firstSolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SudokuMediumPuzzle_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "SudokuMediumPuzzle_patternHash_key" ON "SudokuMediumPuzzle"("patternHash");
CREATE INDEX IF NOT EXISTS "SudokuMediumPuzzle_firstSolverId_idx" ON "SudokuMediumPuzzle"("firstSolverId");
CREATE INDEX IF NOT EXISTS "SudokuMediumPuzzle_createdAt_idx" ON "SudokuMediumPuzzle"("createdAt");

CREATE TABLE IF NOT EXISTS "SudokuHardPuzzle" (
  "id" TEXT NOT NULL,
  "patternHash" VARCHAR(40) NOT NULL,
  "initialGrid" VARCHAR(81) NOT NULL,
  "solutionGrid" VARCHAR(81) NOT NULL,
  "clueCount" INTEGER NOT NULL,
  "challengeRating" INTEGER NOT NULL DEFAULT 3,
  "algorithmVerified" BOOLEAN NOT NULL DEFAULT true,
  "firstSolverId" TEXT,
  "firstSolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SudokuHardPuzzle_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "SudokuHardPuzzle_patternHash_key" ON "SudokuHardPuzzle"("patternHash");
CREATE INDEX IF NOT EXISTS "SudokuHardPuzzle_firstSolverId_idx" ON "SudokuHardPuzzle"("firstSolverId");
CREATE INDEX IF NOT EXISTS "SudokuHardPuzzle_createdAt_idx" ON "SudokuHardPuzzle"("createdAt");

DO $$ BEGIN
  ALTER TABLE "SudokuEasyPuzzle" ADD CONSTRAINT "SudokuEasyPuzzle_firstSolverId_fkey"
    FOREIGN KEY ("firstSolverId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "SudokuMediumPuzzle" ADD CONSTRAINT "SudokuMediumPuzzle_firstSolverId_fkey"
    FOREIGN KEY ("firstSolverId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "SudokuHardPuzzle" ADD CONSTRAINT "SudokuHardPuzzle_firstSolverId_fkey"
    FOREIGN KEY ("firstSolverId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- SudokuGame table
CREATE TABLE IF NOT EXISTS "SudokuGame" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "difficulty" "SudokuDifficulty" NOT NULL,
  "easyPuzzleId" TEXT,
  "mediumPuzzleId" TEXT,
  "hardPuzzleId" TEXT,
  "patternHash" VARCHAR(40) NOT NULL,
  "initialGrid" VARCHAR(81) NOT NULL,
  "solutionGrid" VARCHAR(81) NOT NULL,
  "currentGrid" VARCHAR(81) NOT NULL,
  "notesGrid" TEXT NOT NULL DEFAULT '[]',
  "moveCount" INTEGER NOT NULL DEFAULT 0,
  "mistakes" INTEGER NOT NULL DEFAULT 0,
  "hintsUsed" INTEGER NOT NULL DEFAULT 0,
  "ranked" BOOLEAN NOT NULL DEFAULT true,
  "verifiedFair" BOOLEAN NOT NULL DEFAULT true,
  "disqualifyReason" VARCHAR(40),
  "pointsAwarded" INTEGER NOT NULL DEFAULT 0,
  "durationSec" INTEGER NOT NULL DEFAULT 0,
  "status" "SudokuGameStatus" NOT NULL DEFAULT 'active',
  "monthKey" VARCHAR(7) NOT NULL,
  "yearKey" VARCHAR(4) NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SudokuGame_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SudokuGame_userId_status_idx" ON "SudokuGame"("userId", "status");
CREATE INDEX IF NOT EXISTS "SudokuGame_monthKey_status_verifiedFair_idx" ON "SudokuGame"("monthKey", "status", "verifiedFair");
CREATE INDEX IF NOT EXISTS "SudokuGame_yearKey_status_verifiedFair_idx" ON "SudokuGame"("yearKey", "status", "verifiedFair");
CREATE INDEX IF NOT EXISTS "SudokuGame_patternHash_idx" ON "SudokuGame"("patternHash");

DO $$ BEGIN
  ALTER TABLE "SudokuGame" ADD CONSTRAINT "SudokuGame_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "SudokuGame" ADD CONSTRAINT "SudokuGame_easyPuzzleId_fkey"
    FOREIGN KEY ("easyPuzzleId") REFERENCES "SudokuEasyPuzzle"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "SudokuGame" ADD CONSTRAINT "SudokuGame_mediumPuzzleId_fkey"
    FOREIGN KEY ("mediumPuzzleId") REFERENCES "SudokuMediumPuzzle"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "SudokuGame" ADD CONSTRAINT "SudokuGame_hardPuzzleId_fkey"
    FOREIGN KEY ("hardPuzzleId") REFERENCES "SudokuHardPuzzle"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Declared Monthly & Yearly Champions + Winner Ad reward
CREATE TABLE IF NOT EXISTS "SudokuChampionAward" (
  "id" TEXT NOT NULL,
  "periodType" VARCHAR(8) NOT NULL,
  "periodKey" VARCHAR(7) NOT NULL,
  "winnerUserId" TEXT NOT NULL,
  "solvesCount" INTEGER NOT NULL DEFAULT 0,
  "hardSolvesCount" INTEGER NOT NULL DEFAULT 0,
  "disqualifiedCount" INTEGER NOT NULL DEFAULT 0,
  "totalPoints" INTEGER NOT NULL DEFAULT 0,
  "totalDurationSec" INTEGER NOT NULL DEFAULT 0,
  "rewardType" VARCHAR(24) NOT NULL DEFAULT 'winner_ad',
  "rewardSummary" VARCHAR(240) NOT NULL,
  "winnerAdId" TEXT,
  "adExpiresAt" TIMESTAMP(3),
  "declaredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SudokuChampionAward_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "SudokuChampionAward_periodType_periodKey_key" ON "SudokuChampionAward"("periodType", "periodKey");
CREATE UNIQUE INDEX IF NOT EXISTS "SudokuChampionAward_winnerAdId_key" ON "SudokuChampionAward"("winnerAdId");
CREATE INDEX IF NOT EXISTS "SudokuChampionAward_winnerUserId_idx" ON "SudokuChampionAward"("winnerUserId");

DO $$ BEGIN
  ALTER TABLE "SudokuChampionAward" ADD CONSTRAINT "SudokuChampionAward_winnerUserId_fkey"
    FOREIGN KEY ("winnerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "SudokuChampionAward" ADD CONSTRAINT "SudokuChampionAward_winnerAdId_fkey"
    FOREIGN KEY ("winnerAdId") REFERENCES "Ad"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
