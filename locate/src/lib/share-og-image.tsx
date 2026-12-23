import { ImageResponse } from "next/og";

export const shareOgAlt =
    "Shared location — open the pin and get directions with Locate by wpseemol.";
export const shareOgSize = { width: 1200, height: 630 };

/** Link-preview card for /at and /p/<slug> — the "attachment" chat apps show. */
export function renderShareOgImage() {
    return new ImageResponse(
        (
            <div
                style={{
                    width: "100%",
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    padding: "64px 80px",
                    background: "#07090f",
                    color: "#eef2fa",
                    fontFamily: "sans-serif",
                }}
            >
                <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: 72,
                            height: 72,
                            borderRadius: 18,
                            background: "#1b63ff",
                            fontSize: 34,
                            fontWeight: 800,
                            fontFamily: "monospace",
                        }}
                    >
                        {">_"}
                    </div>
                    <div style={{ fontSize: 30, color: "#7c8db5", letterSpacing: 4 }}>
                        WPSEEMOL · LOCATE
                    </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 56 }}>
                    <div
                        style={{
                            width: 190,
                            height: 190,
                            borderRadius: 95,
                            border: "6px solid #263049",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                        }}
                    >
                        <div
                            style={{
                                width: 84,
                                height: 84,
                                borderRadius: 42,
                                background: "#5b8cff",
                                border: "14px solid #1b2a52",
                            }}
                        />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column" }}>
                        <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 1 }}>
                            Shared location
                        </div>
                        <div style={{ fontSize: 36, color: "#b8c4e0", marginTop: 22 }}>
                            Tap to open the pin and get directions
                        </div>
                    </div>
                </div>

                <div style={{ fontSize: 28, color: "#5b8cff" }}>
                    locate.wpseemol.site · free GPS location &amp; address
                </div>
            </div>
        ),
        shareOgSize,
    );
}
