import { ImageResponse } from "next/og";

export const alt =
  "Sudoku Championship by wpseemol — server-verified Easy, Medium & Hard puzzles, Monthly & Yearly Champions. Made by Seemol Chakroborti.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const GRID = [
  5, 3, 0, 0, 7, 0, 0, 0, 0,
  6, 0, 0, 1, 9, 5, 0, 0, 0,
  0, 9, 8, 0, 0, 0, 0, 6, 0,
  8, 0, 0, 0, 6, 0, 0, 0, 3,
  4, 0, 0, 8, 0, 3, 0, 0, 1,
  7, 0, 0, 0, 2, 0, 0, 0, 6,
  0, 6, 0, 0, 0, 0, 2, 8, 0,
  0, 0, 0, 4, 1, 9, 0, 0, 5,
  0, 0, 0, 0, 8, 0, 0, 7, 9,
];
const GLOW = new Set([4, 13, 31, 40, 49, 67, 76]);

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
          padding: "64px 80px",
          background: "#07090f",
          color: "#eef2fa",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            maxWidth: 610,
          }}
        >
          <div style={{ fontSize: 24, color: "#85a6ff", letterSpacing: 4 }}>
            WPSEEMOL CHAMPIONSHIP
          </div>
          <div
            style={{
              fontSize: 92,
              fontWeight: 800,
              lineHeight: 1,
              marginTop: 18,
            }}
          >
            Sudoku
          </div>
          <div
            style={{
              fontSize: 34,
              color: "#b8c4e0",
              marginTop: 24,
              lineHeight: 1.32,
            }}
          >
            Server-verified Easy, Medium &amp; Hard tables · 3 mistakes = out ·
            Monthly &amp; Yearly Champions.
          </div>
          <div style={{ fontSize: 25, color: "#4f80ff", marginTop: 34 }}>
            by Seemol Chakroborti · sudoku.wpseemol.site
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            width: 414,
            height: 414,
            border: "3px solid #4f80ff",
            borderRadius: 20,
            overflow: "hidden",
            background: "#0c1018",
          }}
        >
          {GRID.map((n, i) => {
            const r = Math.floor(i / 9);
            const c = i % 9;
            const glow = GLOW.has(i);
            return (
              <div
                key={i}
                style={{
                  width: 45,
                  height: 45,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 24,
                  fontWeight: 800,
                  background: glow ? "rgba(27, 99, 255, 0.24)" : "transparent",
                  color: glow ? "#85a6ff" : "#e8ecf4",
                  borderRight:
                    c < 8
                      ? c % 3 === 2
                        ? "2px solid #4f80ff"
                        : "1px solid #1e273a"
                      : "none",
                  borderBottom:
                    r < 8
                      ? r % 3 === 2
                        ? "2px solid #4f80ff"
                        : "1px solid #1e273a"
                      : "none",
                }}
              >
                {n > 0 ? String(n) : ""}
              </div>
            );
          })}
        </div>
      </div>
    ),
    size,
  );
}
