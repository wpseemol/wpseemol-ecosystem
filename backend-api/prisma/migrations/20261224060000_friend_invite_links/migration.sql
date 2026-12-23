-- Personal "add me as a friend" links shared over WhatsApp / Messenger / Telegram / email
CREATE TABLE IF NOT EXISTS "FriendInviteLink" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(24) NOT NULL,
    "userId" TEXT NOT NULL,
    "uses" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FriendInviteLink_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "FriendInviteLink_code_key" ON "FriendInviteLink"("code");
CREATE UNIQUE INDEX IF NOT EXISTS "FriendInviteLink_userId_key" ON "FriendInviteLink"("userId");

DO $$ BEGIN
  ALTER TABLE "FriendInviteLink" ADD CONSTRAINT "FriendInviteLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
