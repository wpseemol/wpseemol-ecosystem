-- Anonymous visitor analytics for the admin dashboard
CREATE TABLE IF NOT EXISTS "SiteVisitDay" (
    "app" VARCHAR(24) NOT NULL,
    "day" DATE NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "visitors" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SiteVisitDay_pkey" PRIMARY KEY ("app", "day")
);
CREATE INDEX IF NOT EXISTS "SiteVisitDay_day_idx" ON "SiteVisitDay"("day");

CREATE TABLE IF NOT EXISTS "SiteVisitor" (
    "app" VARCHAR(24) NOT NULL,
    "day" DATE NOT NULL,
    "hash" CHAR(32) NOT NULL,

    CONSTRAINT "SiteVisitor_pkey" PRIMARY KEY ("app", "day", "hash")
);
CREATE INDEX IF NOT EXISTS "SiteVisitor_day_idx" ON "SiteVisitor"("day");

CREATE TABLE IF NOT EXISTS "SiteVisitPath" (
    "app" VARCHAR(24) NOT NULL,
    "day" DATE NOT NULL,
    "path" VARCHAR(160) NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SiteVisitPath_pkey" PRIMARY KEY ("app", "day", "path")
);
CREATE INDEX IF NOT EXISTS "SiteVisitPath_day_idx" ON "SiteVisitPath"("day");
