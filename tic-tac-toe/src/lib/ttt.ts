export type Cell = "" | "X" | "O";

export type AiDifficulty = "easy" | "medium" | "hard";

export const AI_DIFFICULTIES: {
  id: AiDifficulty;
  label: string;
  blurb: string;
}[] = [
  { id: "easy", label: "Easy", blurb: "Casual — mistakes often" },
  { id: "medium", label: "Medium", blurb: "Solid — slips sometimes" },
  { id: "hard", label: "Hard", blurb: "Perfect minimax" },
];

const DIFFICULTY_KEY = "tictactoe_ai_difficulty";

export function getSavedAiDifficulty(): AiDifficulty {
  if (typeof window === "undefined") return "medium";
  const raw = localStorage.getItem(DIFFICULTY_KEY);
  if (raw === "easy" || raw === "medium" || raw === "hard") return raw;
  return "medium";
}

export function saveAiDifficulty(level: AiDifficulty) {
  if (typeof window === "undefined") return;
  localStorage.setItem(DIFFICULTY_KEY, level);
}

export type GamePlayer = {
  id: string;
  name: string | null;
  /** Only present on your own profile — other players never include it. */
  email?: string;
  username?: string | null;
  firstName?: string | null;
  image?: string | null;
  imageUrl?: string | null;
  googleImageUrl?: string | null;
};

export type GameDto = {
  id: string;
  mode: "ai" | "pvp" | "ai_channel";
  status: "waiting" | "active" | "finished" | "abandoned";
  board: Cell[];
  turn: string;
  winner: string | null;
  aiPlaysAs: string | null;
  aiDifficulty?: AiDifficulty | null;
  moveHistory?: number[];
  canUndo?: boolean;
  playerX: GamePlayer | null;
  playerO: GamePlayer | null;
  updatedAt: string;
  createdAt: string;
};

export function playerLabel(p: GamePlayer | null | undefined): string {
  if (!p) return "—";
  return (
    p.username ||
    (p.firstName || "").trim() ||
    p.name ||
    "Player"
  );
}

export function playerAvatarSrc(p: GamePlayer | null | undefined): string | null {
  if (!p) return null;
  return p.image || p.imageUrl || p.googleImageUrl || null;
}
