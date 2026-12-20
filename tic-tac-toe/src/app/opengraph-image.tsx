import { ImageResponse } from "next/og";

export const alt =
  "Tic-Tac-Toe by wpseemol — play online vs AI or friends. Made by Seemol Chakroborti.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const board = ["X", "O", "X", "", "X", "O", "O", "", "X"];

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "72px 88px",
          background: "#07090f",
          color: "#eef2fa",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 620 }}>
          <div style={{ fontSize: 28, color: "#7c8db5", letterSpacing: 4 }}>
            WPSEEMOL ARENA
          </div>
          <div style={{ fontSize: 96, fontWeight: 800, lineHeight: 1, marginTop: 18 }}>
            Tic-Tac-Toe
          </div>
          <div style={{ fontSize: 36, color: "#b8c4e0", marginTop: 26, lineHeight: 1.3 }}>
            Play online free — vs AI, friends, or the live AI table.
          </div>
          <div style={{ fontSize: 26, color: "#5b8cff", marginTop: 36 }}>
            by Seemol Chakroborti · tictactoe.wpseemol.site
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", width: 390, height: 390 }}>
          {board.map((c, i) => (
            <div
              key={i}
              style={{
                width: 130,
                height: 130,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 88,
                fontWeight: 800,
                color: c === "X" ? "#5b8cff" : "#ff5b8c",
                borderRight: i % 3 < 2 ? "4px solid #263049" : "none",
                borderBottom: i < 6 ? "4px solid #263049" : "none",
              }}
            >
              {c}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
