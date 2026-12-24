-- wpSketch cloud projects
CREATE TABLE IF NOT EXISTS "SketchProject" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "fileKey" VARCHAR(300) NOT NULL,
    "fileBytes" INTEGER NOT NULL,
    "thumbKey" VARCHAR(300) NOT NULL,
    "thumbUrl" VARCHAR(2000) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SketchProject_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SketchProject_userId_updatedAt_idx" ON "SketchProject"("userId", "updatedAt");

DO $$ BEGIN
  ALTER TABLE "SketchProject" ADD CONSTRAINT "SketchProject_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
