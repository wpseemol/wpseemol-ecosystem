-- Admin-managed sponsored ads for the shared ad kit
CREATE TABLE IF NOT EXISTS "Ad" (
    "id" TEXT NOT NULL,
    "advertiser" VARCHAR(40) NOT NULL,
    "kind" VARCHAR(20) NOT NULL DEFAULT 'tool',
    "design" VARCHAR(24) NOT NULL DEFAULT 'classic',
    "label" VARCHAR(60),
    "headline" VARCHAR(120) NOT NULL,
    "body" VARCHAR(240) NOT NULL,
    "cta" VARCHAR(40) NOT NULL,
    "url" VARCHAR(500) NOT NULL,
    "mediaUrl" VARCHAR(500),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Ad_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Ad_active_advertiser_idx" ON "Ad"("active", "advertiser");
CREATE INDEX IF NOT EXISTS "Ad_createdAt_idx" ON "Ad"("createdAt");
