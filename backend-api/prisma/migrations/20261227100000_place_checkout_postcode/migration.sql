-- Keep the full checkout copy with a saved place, plus a dedicated postcode.
-- Guarded so dev databases that already got this via `db push` stay valid.

ALTER TABLE "SavedPlace" ALTER COLUMN "address" TYPE VARCHAR(2000);

ALTER TABLE "SavedPlace" ADD COLUMN IF NOT EXISTS "postcode" VARCHAR(32);
