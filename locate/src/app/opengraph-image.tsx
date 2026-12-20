import { ImageResponse } from "next/og";

export const alt =
  "Locate by wpSeemol — find your current location, GPS coordinates and checkout address. Made by Seemol Chakroborti.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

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
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 680 }}>
          <div style={{ fontSize: 28, color: "#7c8db5", letterSpacing: 4 }}>
            WPSEEMOL TOOLS
          </div>
          <div style={{ fontSize: 104, fontWeight: 800, lineHeight: 1, marginTop: 18 }}>
            Locate
          </div>
          <div style={{ fontSize: 36, color: "#b8c4e0", marginTop: 26, lineHeight: 1.3 }}>
            Your current location, GPS lat/lng and copy-ready checkout address.
          </div>
          <div style={{ fontSize: 26, color: "#5b8cff", marginTop: 36 }}>
            by Seemol Chakroborti · locate.wpseemol.site
          </div>
        </div>
        <div
          style={{
            width: 300,
            height: 300,
            borderRadius: 150,
            border: "6px solid #263049",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              width: 120,
              height: 120,
              borderRadius: 60,
              background: "#5b8cff",
              border: "18px solid #1b2a52",
            }}
          />
        </div>
      </div>
    ),
    size,
  );
}
