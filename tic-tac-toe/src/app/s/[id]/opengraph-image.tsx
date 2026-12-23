import { ImageResponse } from "next/og";
import { OUTCOME_LABEL, loadShare, opponentPhrase, ownerName } from "@/lib/record";

export const alt = "Tic-Tac-Toe result card by wpseemol";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BG = "#07090f";
const TEXT = "#eef2fa";
const MUTED = "#8b93a7";
const LINE = "#263049";
const X = "#5b8cff";
const O = "#ff5b8c";
const TONE = { win: "#2fd38a", loss: "#ff5b6b", draw: "#9db4ff", record: "#5b8cff" } as const;

function Board({ board, line }: { board: string[]; line: number[] | null }) {
  const win = new Set(line ?? []);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", width: 390, height: 390, gap: 12 }}>
      {board.map((c, i) => (
        <div
          key={i}
          style={{
            width: 122,
            height: 122,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 22,
            fontSize: 84,
            fontWeight: 800,
            color: c === "X" ? X : O,
            background: win.has(i) ? (c === "X" ? "rgba(91,140,255,0.22)" : "rgba(255,91,140,0.22)") : "#10141f",
            border: `3px solid ${win.has(i) ? (c === "X" ? X : O) : LINE}`,
          }}
        >
          {c}
        </div>
      ))}
    </div>
  );
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const share = await loadShare(id, { preview: true });
  const tone = share ? (share.kind === "game" ? TONE[share.data.game.outcome ?? "draw"] : TONE.record) : TONE.record;
  const name = share ? ownerName(share.data.owner) : "Tic-Tac-Toe";

  let headline = "Tic-Tac-Toe";
  let sub = "Play free vs AI or friends";
  let stats: { k: string; v: string }[] = [];
  let board: string[] = ["X", "O", "X", "", "X", "O", "O", "", "X"];
  let line: number[] | null = [0, 4, 8];

  if (share?.kind === "game") {
    const g = share.data.game;
    headline = OUTCOME_LABEL[g.outcome ?? "draw"];
    sub = `vs ${opponentPhrase(g)} · ${g.moves} moves`;
    board = g.board;
    line = g.winningLine;
    const o = share.data.overall;
    if (o?.played) stats = [{ k: "WINS", v: String(o.wins) }, { k: "DRAWS", v: String(o.draws) }, { k: "LOSSES", v: String(o.losses) }];
  } else if (share?.kind === "record") {
    const o = share.data.record.overall;
    headline = `${o.winRate}% wins`;
    sub = `${o.played} games finished`;
    stats = [{ k: "WINS", v: String(o.wins) }, { k: "DRAWS", v: String(o.draws) }, { k: "LOSSES", v: String(o.losses) }];
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "64px 80px",
          background: `radial-gradient(circle at 85% 10%, ${tone}44, transparent 45%), ${BG}`,
          color: TEXT,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 600 }}>
          <div style={{ fontSize: 26, color: MUTED, letterSpacing: 4 }}>{`${name.toUpperCase()} · TIC-TAC-TOE`}</div>
          <div style={{ fontSize: 112, fontWeight: 800, lineHeight: 1, marginTop: 20, color: tone }}>{headline}</div>
          <div style={{ fontSize: 40, marginTop: 20, color: TEXT }}>{sub}</div>
          {stats.length ? (
            <div style={{ display: "flex", gap: 16, marginTop: 40 }}>
              {stats.map((s) => (
                <div
                  key={s.k}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    padding: "14px 24px",
                    borderRadius: 20,
                    border: `2px solid ${LINE}`,
                    background: "#10141f",
                  }}
                >
                  <div style={{ fontSize: 48, fontWeight: 800 }}>{s.v}</div>
                  <div style={{ fontSize: 20, color: MUTED, letterSpacing: 3 }}>{s.k}</div>
                </div>
              ))}
            </div>
          ) : null}
          <div style={{ fontSize: 24, color: X, marginTop: 40 }}>tictactoe.wpseemol.site</div>
        </div>
        {share?.kind === "record" ? null : <Board board={board} line={line} />}
      </div>
    ),
    size,
  );
}
