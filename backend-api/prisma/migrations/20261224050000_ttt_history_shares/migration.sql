-- Tic-tac-toe history: finish time on games + shared result / record snapshots
ALTER TABLE "Game" ADD COLUMN IF NOT EXISTS "finishedAt" TIMESTAMP(3);

-- Games that already ended: best known finish time is their last update.
UPDATE "Game" SET "finishedAt" = "updatedAt" WHERE "status" = 'finished' AND "finishedAt" IS NULL;

CREATE INDEX IF NOT EXISTS "Game_finishedAt_idx" ON "Game"("finishedAt");

CREATE TABLE IF NOT EXISTS "TttShare" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" VARCHAR(12) NOT NULL,
    "gameId" TEXT,
    "data" JSONB NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TttShare_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "TttShare_userId_createdAt_idx" ON "TttShare"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "TttShare_gameId_idx" ON "TttShare"("gameId");

DO $$ BEGIN
  ALTER TABLE "TttShare" ADD CONSTRAINT "TttShare_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "TttShare" ADD CONSTRAINT "TttShare_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
