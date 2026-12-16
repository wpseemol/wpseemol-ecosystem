export type Cell = "" | "X" | "O";

export type GameDto = {
  id: string;
  mode: "ai" | "pvp" | "ai_channel";
  status: "waiting" | "active" | "finished" | "abandoned";
  board: Cell[];
  turn: string;
  winner: string | null;
  aiPlaysAs: string | null;
  moveHistory?: number[];
  canUndo?: boolean;
  playerX: { id: string; name: string | null; email: string } | null;
  playerO: { id: string; name: string | null; email: string } | null;
  updatedAt: string;
  createdAt: string;
};
