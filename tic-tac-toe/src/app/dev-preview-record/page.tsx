// TEMP dev preview — delete after screenshot
import { RecordCard } from "@/components/record/RecordCard";
import { ResultCard } from "@/components/record/ResultCard";
import type { GameShareData, PlayerRecord } from "@/lib/record";

const owner = { id: "u1", name: "Seemol Chakroborti", username: "seemol", firstName: "Seemol", image: null };
const b = (w: number, d: number, l: number) => ({ played: w + d + l, wins: w, draws: d, losses: l, winRate: Math.round((w / Math.max(1, w + d + l)) * 100) });
const record: PlayerRecord = {
  overall: b(18, 9, 5),
  vsAi: { easy: b(9, 1, 0), medium: b(6, 3, 2), hard: b(0, 4, 0) },
  online: b(2, 1, 2),
  channel: b(1, 0, 1),
  currentStreak: { kind: "win", count: 3 },
  bestWinStreak: 6,
  fastestWin: 5,
  hardUnbeaten: true,
  recent: ["win", "win", "win", "draw", "loss", "win", "draw", "win", "win", "loss"],
  firstPlayedAt: null,
  lastPlayedAt: null,
};
const game: GameShareData = {
  owner,
  overall: record.overall,
  game: {
    id: "g1", mode: "ai", aiDifficulty: "medium", myMark: "X", outcome: "win", winner: "X",
    board: ["X", "O", "", "X", "O", "", "X", "", ""], winningLine: [0, 3, 6], moves: 5,
    opponent: { kind: "ai", label: "AI · medium", player: null },
    createdAt: new Date().toISOString(), finishedAt: new Date().toISOString(),
  },
};

export default function Page() {
  return (
    <div className="shell grid gap-6 py-6">
      <ResultCard data={game} />
      <RecordCard record={record} owner={owner} />
    </div>
  );
}
