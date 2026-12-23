import { ImageResponse } from "next/og";

export const shareOgAlt =
    "Shared location — open the pin and get directions with Locate by wpseemol.";
export const shareOgSize = { width: 1200, height: 630 };

const brandRow = (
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
);

/** Card with the place's public cover photo on the right. */
function photoCard(title: string, photoSrc: string) {
    return new ImageResponse(
        (
            <div
                style={{
                    width: "100%",
                    height: "100%",
                    display: "flex",
                    background: "#07090f",
                    color: "#eef2fa",
                    fontFamily: "sans-serif",
                }}
            >
                <div
                    style={{
                        width: 600,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        padding: "56px 48px 56px 64px",
                    }}
                >
                    {brandRow}
                    <div style={{ display: "flex", flexDirection: "column" }}>
                        <div style={{ fontSize: 26, color: "#5b8cff", letterSpacing: 3 }}>
                            SHARED LOCATION
                        </div>
                        <div
                            style={{
                                fontSize: title.length > 22 ? 56 : 68,
                                fontWeight: 800,
                                lineHeight: 1.05,
                                marginTop: 14,
                            }}
                        >
                            {title.length > 48 ? `${title.slice(0, 47)}…` : title}
                        </div>
                        <div style={{ fontSize: 30, color: "#b8c4e0", marginTop: 20 }}>
                            Tap to open the pin and get directions
                        </div>
                    </div>
                    <div style={{ fontSize: 24, color: "#5b8cff" }}>locate.wpseemol.site</div>
                </div>
                <div style={{ flex: 1, display: "flex", alignItems: "center", paddingRight: 40 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
                    <img
                        src={photoSrc}
                        width={560}
                        height={420}
                        style={{ width: 560, height: 420, objectFit: "cover", borderRadius: 28 }}
                    />
                </div>
            </div>
        ),
        shareOgSize,
    );
}

/** Link-preview card for /at and /p/<slug> — the "attachment" chat apps show. */
export function renderShareOgImage(opts: { title?: string; photoSrc?: string } = {}) {
    if (opts.photoSrc) return photoCard(opts.title || "Shared location", opts.photoSrc);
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
                {brandRow}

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
