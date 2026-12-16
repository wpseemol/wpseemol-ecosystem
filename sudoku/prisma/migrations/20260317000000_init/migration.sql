-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "displayName" TEXT NOT NULL,
    "username" TEXT,
    "avatarUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "MonthlyRotation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "monthKey" TEXT NOT NULL,
    "priorityOrder" TEXT NOT NULL,
    "activeDifficulty" TEXT NOT NULL,
    "winnerUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MonthlyRotation_winnerUserId_fkey" FOREIGN KEY ("winnerUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SudokuPuzzle" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patternHash" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "initialGrid" TEXT NOT NULL,
    "solutionGrid" TEXT NOT NULL,
    "challengeRating" INTEGER NOT NULL DEFAULT 1,
    "firstSolverUserId" TEXT,
    "firstSolvedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SudokuPuzzle_firstSolverUserId_fkey" FOREIGN KEY ("firstSolverUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GameSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "puzzleId" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "currentGrid" TEXT NOT NULL,
    "notesGrid" TEXT NOT NULL DEFAULT '[]',
    "mistakes" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "elapsedSeconds" INTEGER NOT NULL DEFAULT 0,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    CONSTRAINT "GameSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "GameSession_puzzleId_fkey" FOREIGN KEY ("puzzleId") REFERENCES "SudokuPuzzle" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "MonthlyRotation_monthKey_key" ON "MonthlyRotation"("monthKey");

-- CreateIndex
CREATE UNIQUE INDEX "SudokuPuzzle_patternHash_key" ON "SudokuPuzzle"("patternHash");

-- CreateIndex
CREATE INDEX "GameSession_userId_status_idx" ON "GameSession"("userId", "status");

-- CreateIndex
CREATE INDEX "GameSession_puzzleId_idx" ON "GameSession"("puzzleId");

