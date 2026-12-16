import type { PublicSession } from "./game-service";
import type { Difficulty } from "./sudoku/types";

async function json<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export type HomePayload = {
  ok: true;
  monthKey: string;
  priorityOrder: Difficulty[];
  activeDifficulty: Difficulty;
  monthlyWinner: {
    id: string;
    displayName: string;
    username: string | null;
    avatarUrl: string | null;
    solvesThisMonth?: number;
    pointsHint?: string;
  } | null;
  me: {
    id: string;
    displayName: string;
    username: string | null;
    avatarUrl: string | null;
  } | null;
  activeSession: PublicSession | null;
  recentSessions: Array<{
    id: string;
    status: string;
    difficulty: Difficulty;
    mistakes: number;
    elapsedSeconds: number;
    patternHash: string;
    startedAt: string;
    completedAt: string | null;
  }>;
};

export async function fetchHome(): Promise<HomePayload> {
  return json(await fetch("/api/home", { credentials: "include" }));
}

export async function startGame(body: {
  difficulty?: Difficulty;
  useMonthlyPriority?: boolean;
}): Promise<{ ok: true; session: PublicSession }> {
  return json(
    await fetch("/api/games/start", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

export async function postMove(
  id: string,
  body: {
    cellIndex: number;
    value?: number;
    notesMode?: boolean;
    notes?: number[];
    hint?: boolean;
    elapsedSeconds?: number;
  },
): Promise<{
  ok: true;
  session: PublicSession;
  incorrect?: boolean;
}> {
  return json(
    await fetch(`/api/games/${id}/move`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

export async function fetchProfile(id?: string) {
  const path = id ? `/api/users/${id}` : "/api/users/me";
  return json<{
    ok: true;
    user: {
      id: string;
      displayName: string;
      username: string | null;
      avatarUrl: string | null;
      createdAt: string;
    };
    stats: {
      gamesPlayed: number;
      totalSolved: number;
      destroyed: number;
      currentStreak: number;
      solvesThisMonth: number;
    };
    firstSolvedPatterns: Array<{
      id: string;
      patternHash: string;
      difficulty: Difficulty;
      firstSolvedAt: string | null;
      challengeRating: number;
      badge: string;
    }>;
    recentGames: Array<{
      id: string;
      status: string;
      difficulty: Difficulty;
      mistakes: number;
      elapsedSeconds: number;
      patternHash: string;
      startedAt: string;
      completedAt: string | null;
    }>;
  }>(await fetch(path, { credentials: "include" }));
}

export async function patchMe(body: {
  displayName?: string;
  username?: string | null;
  avatarUrl?: string | null;
}) {
  return json(
    await fetch("/api/users/me", {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}
