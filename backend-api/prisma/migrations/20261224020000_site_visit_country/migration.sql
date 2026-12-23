-- Visitors per country (from the edge IP-country header; no IP stored)
CREATE TABLE IF NOT EXISTS "SiteVisitCountry" (
    "app" VARCHAR(24) NOT NULL,
    "day" DATE NOT NULL,
    "country" CHAR(2) NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "visitors" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SiteVisitCountry_pkey" PRIMARY KEY ("app", "day", "country")
);
CREATE INDEX IF NOT EXISTS "SiteVisitCountry_day_idx" ON "SiteVisitCountry"("day");
