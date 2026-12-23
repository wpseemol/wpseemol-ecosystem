-- Ad layout type: card | poster | banner | text
ALTER TABLE "Ad" ADD COLUMN IF NOT EXISTS "format" VARCHAR(12) NOT NULL DEFAULT 'card';
