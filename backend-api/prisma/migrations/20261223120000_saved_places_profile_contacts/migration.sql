-- Profile contact fields + Locate saved places.
-- Guarded so dev databases that already got this via `db push` stay valid.

-- AlterTable
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "whatsapp" VARCHAR(20);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "socialLinks" JSONB;

-- CreateTable
CREATE TABLE IF NOT EXISTS "SavedPlace" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "category" VARCHAR(16) NOT NULL DEFAULT 'other',
    "landmark" VARCHAR(300),
    "address" VARCHAR(500),
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "accuracyM" INTEGER,
    "shareSlug" VARCHAR(24),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedPlace_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "SavedPlace_shareSlug_key" ON "SavedPlace"("shareSlug");
CREATE INDEX IF NOT EXISTS "SavedPlace_userId_createdAt_idx" ON "SavedPlace"("userId", "createdAt");

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "SavedPlace" ADD CONSTRAINT "SavedPlace_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;
