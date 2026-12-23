import { apiFetch, type PersonCard } from "@/lib/auth";
import type { NotesGrid } from "@/lib/sudoku/types";

export type SudokuDifficulty = "easy" | "medium" | "hard";
export type SudokuGameStatus = "active" | "solved" | "disqualified" | "abandoned";

export type PublicSudokuGame = {
  id: string;
  difficulty: SudokuDifficulty;
  patternHash: string;
  initialGrid: string;
  currentGrid: string;
  notesGrid: NotesGrid;
  moveCount: number;
  mistakes: number;
  maxMistakes: number;
  hintsUsed: number;
  ranked: boolean;
  verifiedFair: boolean;
  disqualifyReason: string | null;
  pointsAwarded: number;
  durationSec: number;
  status: SudokuGameStatus;
  monthKey: string;
  yearKey: string;
  startedAt: string;
  finishedAt: string | null;
  firstSolver: PersonCard | null;
  isFirstSolveClaim?: boolean;
  scoreBreakdown?: {
    basePoints: number;
    speedBonus: number;
    cleanBonus: number;
    mistakePenalty: number;
    firstSolverBonus: number;
  };
  nextGame?: PublicSudokuGame | null;
  message?: string;
};

export type LeaderboardEntry = {
  rank: number;
  player: PersonCard;
  solvesCount: number;
  hardSolvesCount: number;
  disqualifiedCount: number;
  totalPoints: number;
  totalDurationSec: number;
};

export type DeclaredAward = {
  id: string;
  periodType: "month" | "year" | string;
  periodKey: string;
  winner: PersonCard;
  solvesCount: number;
  hardSolvesCount: number;
  disqualifiedCount: number;
  totalPoints: number;
  rewardType: string;
  rewardSummary: string;
  adExpiresAt: string | null;
  declaredAt: string;
  hasLiveAd: boolean;
};

export type WinnerAdInfo = {
  id: string;
  headline: string;
  body: string;
  cta: string;
  url: string;
  mediaUrl: string | null;
  design: string;
  active: boolean;
  expiresAt: string | null;
};

export type EligibleWinnerAward = {
  id: string;
  periodType: string;
  periodKey: string;
  totalPoints: number;
  rewardType: string;
  rewardSummary: string;
  adExpiresAt: string | null;
  winnerAd: WinnerAdInfo | null;
};

export type ArenaPayload = {
  ok: true;
  monthKey: string;
  yearKey: string;
  priorityOrder: SudokuDifficulty[];
  activeDifficulty: SudokuDifficulty;
  rewardProgram: {
    currentMode: string;
    adDurationDays: number;
    summary: string;
    futurePrizeNote: string;
  };
  puzzleBank: {
    easy: number;
    medium: number;
    hard: number;
  };
  monthlyLeader: LeaderboardEntry | null;
  yearlyLeader: LeaderboardEntry | null;
  monthlyLeaderboard: LeaderboardEntry[];
  yearlyLeaderboard: LeaderboardEntry[];
  declaredAwards: DeclaredAward[];
  myStanding: {
    rulesSeenAt: string | null;
    monthPoints: number;
    monthSolves: number;
    monthDisqualified: number;
    monthRank: number | null;
    yearPoints: number;
    yearSolves: number;
    yearRank: number | null;
  } | null;
  activeGame: PublicSudokuGame | null;
  recentGames: Array<{
    id: string;
    difficulty: SudokuDifficulty;
    status: SudokuGameStatus;
    mistakes: number;
    hintsUsed: number;
    ranked: boolean;
    pointsAwarded: number;
    durationSec: number;
    disqualifyReason: string | null;
    patternHash: string;
    startedAt: string;
    finishedAt: string | null;
  }>;
  eligibleWinnerAward: EligibleWinnerAward | null;
};

export type SudokuProfilePayload = {
  ok: true;
  isMe: boolean;
  profile: PersonCard & {
    email: string | null;
    phone: string | null;
    birthDate: string | null;
    joinedAt: string;
  };
  stats: {
    gamesPlayed: number;
    totalSolved: number;
    disqualified: number;
    easySolved: number;
    mediumSolved: number;
    hardSolved: number;
    currentStreak: number;
    solvesThisMonth: number;
    monthPoints: number;
    yearPoints: number;
  };
  awards: Array<{
    id: string;
    periodType: string;
    periodKey: string;
    totalPoints: number;
    rewardType: string;
    rewardSummary: string;
    declaredAt: string;
  }>;
  firstSolvedPatterns: Array<{
    id: string;
    difficulty: SudokuDifficulty;
    patternHash: string;
    badge: string;
    challengeRating: number;
    firstSolvedAt: string | null;
  }>;
  recentGames: Array<{
    id: string;
    difficulty: SudokuDifficulty;
    status: SudokuGameStatus;
    mistakes: number;
    hintsUsed: number;
    pointsAwarded: number;
    durationSec: number;
    disqualifyReason: string | null;
    patternHash: string;
    startedAt: string;
    finishedAt: string | null;
  }>;
};

export type SudokuNotification = {
  id: string;
  type: string;
  readAt: string | null;
  createdAt: string;
  actor: PersonCard | null;
};

export function fetchArena(): Promise<ArenaPayload> {
  return apiFetch<ArenaPayload>("/v1/sudoku/arena");
}

export function ackSudokuRules(): Promise<{ ok: true; rulesSeenAt: string }> {
  return apiFetch("/v1/sudoku/rules-ack", { method: "POST", body: "{}" });
}

export function startSudokuGame(body: {
  difficulty?: SudokuDifficulty;
  useFeatured?: boolean;
}): Promise<{ ok: true; game: PublicSudokuGame }> {
  return apiFetch("/v1/sudoku/games/start", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function sendSudokuMove(
  id: string,
  body: {
    cellIndex: number;
    value?: number;
    notesMode?: boolean;
    notes?: number[];
    hint?: boolean;
  },
): Promise<{
  ok: true;
  game: PublicSudokuGame;
  incorrect?: boolean;
  disqualified?: boolean;
}> {
  return apiFetch(`/v1/sudoku/games/${encodeURIComponent(id)}/move`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function resignSudokuGame(
  id: string,
): Promise<{ ok: true; game: PublicSudokuGame }> {
  return apiFetch(`/v1/sudoku/games/${encodeURIComponent(id)}/resign`, {
    method: "POST",
    body: "{}",
  });
}

export function fetchSudokuProfile(userId: string): Promise<SudokuProfilePayload> {
  return apiFetch(`/v1/sudoku/users/${encodeURIComponent(userId)}`);
}

export function fetchSudokuNotifications(): Promise<{
  ok: true;
  unread: number;
  notifications: SudokuNotification[];
}> {
  return apiFetch("/v1/sudoku/notifications?limit=25");
}

export function markSudokuNotificationsRead(ids?: string[]): Promise<{
  ok: true;
  marked: number;
}> {
  return apiFetch("/v1/sudoku/notifications/read", {
    method: "POST",
    body: JSON.stringify(ids ? { ids } : {}),
  });
}

export function saveWinnerAd(body: {
  awardId?: string;
  headline: string;
  body: string;
  cta?: string;
  url: string;
  mediaUrl?: string | null;
  design?: string;
}): Promise<{ ok: true; ad: WinnerAdInfo }> {
  return apiFetch("/v1/sudoku/winner-ad", {
    method: "POST",
    body: JSON.stringify(body),
  });
}
