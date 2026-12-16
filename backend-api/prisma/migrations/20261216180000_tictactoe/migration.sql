-- AlterEnum
ALTER TYPE "AppLevel" ADD VALUE 'tictactoe';

-- CreateEnum
CREATE TYPE "FriendshipStatus" AS ENUM ('pending', 'accepted', 'declined');
CREATE TYPE "PlayRequestStatus" AS ENUM ('pending', 'accepted', 'declined', 'cancelled');
CREATE TYPE "GameMode" AS ENUM ('ai', 'pvp', 'ai_channel');
CREATE TYPE "GameStatus" AS ENUM ('waiting', 'active', 'finished', 'abandoned');

-- CreateTable
CREATE TABLE "Friendship" (
    "id" TEXT NOT NULL,
    "fromUserId" TEXT NOT NULL,
    "toUserId" TEXT NOT NULL,
    "status" "FriendshipStatus" NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Friendship_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PlayRequest" (
    "id" TEXT NOT NULL,
    "fromUserId" TEXT NOT NULL,
    "toUserId" TEXT NOT NULL,
    "status" "PlayRequestStatus" NOT NULL DEFAULT 'pending',
    "gameId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlayRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GameInvite" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "fromUserId" TEXT NOT NULL,
    "gameId" TEXT,
    "acceptedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GameInvite_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Game" (
    "id" TEXT NOT NULL,
    "mode" "GameMode" NOT NULL,
    "status" "GameStatus" NOT NULL DEFAULT 'waiting',
    "board" VARCHAR(32) NOT NULL DEFAULT ',,,,,,,,,',
    "turn" VARCHAR(1) NOT NULL DEFAULT 'X',
    "playerXId" TEXT,
    "playerOId" TEXT,
    "winner" VARCHAR(8),
    "aiPlaysAs" VARCHAR(1),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Game_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Friendship_fromUserId_toUserId_key" ON "Friendship"("fromUserId", "toUserId");
CREATE INDEX "Friendship_toUserId_status_idx" ON "Friendship"("toUserId", "status");
CREATE INDEX "Friendship_fromUserId_status_idx" ON "Friendship"("fromUserId", "status");
CREATE INDEX "PlayRequest_toUserId_status_idx" ON "PlayRequest"("toUserId", "status");
CREATE INDEX "PlayRequest_fromUserId_status_idx" ON "PlayRequest"("fromUserId", "status");
CREATE UNIQUE INDEX "GameInvite_token_key" ON "GameInvite"("token");
CREATE INDEX "GameInvite_email_idx" ON "GameInvite"("email");
CREATE INDEX "GameInvite_fromUserId_idx" ON "GameInvite"("fromUserId");
CREATE INDEX "GameInvite_expiresAt_idx" ON "GameInvite"("expiresAt");
CREATE INDEX "Game_status_mode_idx" ON "Game"("status", "mode");
CREATE INDEX "Game_playerXId_idx" ON "Game"("playerXId");
CREATE INDEX "Game_playerOId_idx" ON "Game"("playerOId");
CREATE INDEX "Game_updatedAt_idx" ON "Game"("updatedAt");

-- AddForeignKey
ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_fromUserId_fkey" FOREIGN KEY ("fromUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_toUserId_fkey" FOREIGN KEY ("toUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayRequest" ADD CONSTRAINT "PlayRequest_fromUserId_fkey" FOREIGN KEY ("fromUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayRequest" ADD CONSTRAINT "PlayRequest_toUserId_fkey" FOREIGN KEY ("toUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayRequest" ADD CONSTRAINT "PlayRequest_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "GameInvite" ADD CONSTRAINT "GameInvite_fromUserId_fkey" FOREIGN KEY ("fromUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GameInvite" ADD CONSTRAINT "GameInvite_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Game" ADD CONSTRAINT "Game_playerXId_fkey" FOREIGN KEY ("playerXId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Game" ADD CONSTRAINT "Game_playerOId_fkey" FOREIGN KEY ("playerOId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
