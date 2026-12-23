-- Locate saved places: photos (+ public toggle) and sending a place to another user.
-- Guarded so dev databases that already got this via `db push` stay valid.

-- AlterTable
ALTER TABLE "SavedPlace" ADD COLUMN IF NOT EXISTS "photosPublic" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE IF NOT EXISTS "SavedPlacePhoto" (
    "id" TEXT NOT NULL,
    "placeId" TEXT NOT NULL,
    "key" VARCHAR(300) NOT NULL,
    "url" VARCHAR(2000) NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "bytes" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedPlacePhoto_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PlaceShare" (
    "id" TEXT NOT NULL,
    "placeId" TEXT NOT NULL,
    "fromUserId" TEXT NOT NULL,
    "toUserId" TEXT NOT NULL,
    "showPhotos" BOOLEAN NOT NULL DEFAULT false,
    "note" VARCHAR(200),
    "seenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlaceShare_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SavedPlacePhoto_placeId_position_idx" ON "SavedPlacePhoto"("placeId", "position");
CREATE UNIQUE INDEX IF NOT EXISTS "PlaceShare_placeId_toUserId_key" ON "PlaceShare"("placeId", "toUserId");
CREATE INDEX IF NOT EXISTS "PlaceShare_toUserId_createdAt_idx" ON "PlaceShare"("toUserId", "createdAt");
CREATE INDEX IF NOT EXISTS "PlaceShare_fromUserId_createdAt_idx" ON "PlaceShare"("fromUserId", "createdAt");

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "SavedPlacePhoto" ADD CONSTRAINT "SavedPlacePhoto_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "SavedPlace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "PlaceShare" ADD CONSTRAINT "PlaceShare_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "SavedPlace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "PlaceShare" ADD CONSTRAINT "PlaceShare_fromUserId_fkey" FOREIGN KEY ("fromUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "PlaceShare" ADD CONSTRAINT "PlaceShare_toUserId_fkey" FOREIGN KEY ("toUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;
