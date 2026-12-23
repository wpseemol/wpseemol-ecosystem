-- Profile privacy: email hidden by default, public phone, date of birth
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "emailPublic" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "phone" VARCHAR(20);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "phonePublic" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "birthDate" DATE;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "birthDatePublic" BOOLEAN NOT NULL DEFAULT false;

-- In-app notifications
CREATE TABLE IF NOT EXISTS "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "actorId" TEXT,
    "type" VARCHAR(32) NOT NULL,
    "app" VARCHAR(24) NOT NULL DEFAULT 'tictactoe',
    "friendshipId" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- "People you may know" → Remove
CREATE TABLE IF NOT EXISTS "FriendSuggestionDismissal" (
    "userId" TEXT NOT NULL,
    "dismissedUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FriendSuggestionDismissal_pkey" PRIMARY KEY ("userId","dismissedUserId")
);

CREATE INDEX IF NOT EXISTS "Notification_userId_readAt_createdAt_idx" ON "Notification"("userId", "readAt", "createdAt");
CREATE INDEX IF NOT EXISTS "Notification_friendshipId_idx" ON "Notification"("friendshipId");
CREATE INDEX IF NOT EXISTS "FriendSuggestionDismissal_dismissedUserId_idx" ON "FriendSuggestionDismissal"("dismissedUserId");

DO $$ BEGIN
  ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "Notification" ADD CONSTRAINT "Notification_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "FriendSuggestionDismissal" ADD CONSTRAINT "FriendSuggestionDismissal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "FriendSuggestionDismissal" ADD CONSTRAINT "FriendSuggestionDismissal_dismissedUserId_fkey" FOREIGN KEY ("dismissedUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
