"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { toolHref, type Tool } from "@/lib/tools";

type Props = {
    tool: Tool;
    active: boolean;
    /** When preview scrub hits an edge, parent can advance tools via page scroll. */
    onEdgeRelease?: (direction: "up" | "down") => void;
};

/**
 * Live tool preview — no native scrollbar.
 * Pointer Y + wheel scrub the mock (or try live iframe). Edge wheel releases to the page so tools change.
 */
export default function ToolScreenshot({ tool, active, onEdgeRelease }: Props) {
    const kind = tool.preview || "generic";
    const href = toolHref(tool);

    return (
        <div
            className={`tool-shot absolute inset-0 transition-all duration-500 ease-fluid ${
                active
                    ? "z-10 translate-y-0 scale-100 opacity-100"
                    : "pointer-events-none z-0 translate-y-3 scale-[0.98] opacity-0"
            }`}
            aria-hidden={!active}
        >
            <div className="flex h-full min-h-full flex-col overflow-hidden rounded-xl border border-line bg-elev shadow-[0_20px_50px_-24px_rgb(0_0_0_/0.55)] sm:rounded-2xl">
                <div className="flex items-center gap-2 border-b border-line bg-surface px-3 py-2.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[color-mix(in_srgb,var(--danger)_70%,#999)]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[color-mix(in_srgb,#e8b84a_80%,#999)]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[color-mix(in_srgb,var(--signal)_70%,#999)]" />
                    <div className="ml-2 flex-1 truncate rounded-md border border-line bg-elev px-2.5 py-1 font-mono text-[10px] text-muted">
                        {tool.url.replace(/^https?:\/\//, "")}
                    </div>
                </div>

                <div className="relative min-h-0 flex-1 overflow-hidden bg-ink">
                    {tool.screenshot ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                            src={tool.screenshot}
                            alt=""
                            className="h-full w-full object-cover object-top"
                        />
                    ) : (
                        <LivePreviewScrub
                            key={tool.slug}
                            tool={tool}
                            kind={kind}
                            href={href}
                            active={active}
                            onEdgeRelease={onEdgeRelease}
                        />
                    )}
                </div>
            </div>
        </div>
    );
}

function LivePreviewScrub({
    tool,
    kind,
    href,
    active,
    onEdgeRelease,
}: {
    tool: Tool;
    kind: NonNullable<Tool["preview"]> | "generic";
    href: string;
    active: boolean;
    onEdgeRelease?: (direction: "up" | "down") => void;
}) {
    const frameRef = useRef<HTMLDivElement>(null);
    const shotRef = useRef<HTMLDivElement>(null);
    const yRef = useRef(0);
    const travelRef = useRef(0);
    const tweenRef = useRef<gsap.core.Tween | null>(null);
    const [progress, setProgress] = useState(0);
    const [scrolling, setScrolling] = useState(false);
    /** Cursor scrub is the reliable no-scrollbar UX; live embed is optional. */
    const [mode, setMode] = useState<"live" | "mock">("mock");

    const measure = () => {
        const frame = frameRef.current;
        const shot = shotRef.current;
        if (!frame || !shot) return 0;
        const travel = Math.max(0, shot.scrollHeight - frame.clientHeight);
        travelRef.current = travel;
        return travel;
    };

    const applyY = (y: number, travel: number, immediate = true) => {
        const shot = shotRef.current;
        if (!shot) return;
        const clamped = gsap.utils.clamp(-travel, 0, y);
        if (immediate) {
            gsap.set(shot, { y: clamped });
            yRef.current = clamped;
            setProgress(
                travel > 0 ? Math.min(1, Math.abs(clamped) / travel) : 0,
            );
            return;
        }
        tweenRef.current?.kill();
        tweenRef.current = gsap.to(shot, {
            y: clamped,
            duration: 0.38,
            ease: "power3.out",
            onUpdate: () => {
                const cy = Number(gsap.getProperty(shot, "y")) || 0;
                yRef.current = cy;
                setProgress(
                    travel > 0 ? Math.min(1, Math.abs(cy) / travel) : 0,
                );
            },
        });
    };

    useEffect(() => {
        if (!active) return;
        const frame = frameRef.current;
        if (!frame) return;

        // Live iframe: hide chrome scrollbars via wrapper; pointer moves don't cross-origin scrub.
        // Fall back to mock scrub for reliable cursor + wheel UX.
        if (mode === "live") {
            const onWheel = (e: WheelEvent) => {
                // Over iframe — let native scroll happen inside; at frame chrome edges, release page.
                const t = e.target as HTMLElement | null;
                if (t?.tagName === "IFRAME") {
                    // Can't read iframe scroll cross-origin — slight delay then release on sustained wheel
                    return;
                }
                e.preventDefault();
            };
            frame.addEventListener("wheel", onWheel, { passive: false });
            return () => frame.removeEventListener("wheel", onWheel);
        }

        const shot = shotRef.current;
        if (!shot) return;

        gsap.set(shot, { y: 0, force3D: true });
        yRef.current = 0;
        setProgress(0);

        const reduced = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;
        let edgeLock = 0;

        const refresh = () => applyY(yRef.current, measure());

        const onMove = (e: PointerEvent) => {
            if (reduced) return;
            const travel = measure();
            if (travel <= 16) return;
            const rect = frame.getBoundingClientRect();
            if (rect.height <= 0) return;
            setScrolling(true);
            const ratio = gsap.utils.clamp(
                0,
                1,
                (e.clientY - rect.top) / rect.height,
            );
            const eased = ratio * ratio * (3 - 2 * ratio);
            applyY(-travel * eased, travel);
            edgeLock = 0;
        };

        const onEnter = () => {
            if (reduced) return;
            refresh();
            setScrolling(true);
            edgeLock = 0;
        };

        const onLeave = () => setScrolling(false);

        const onWheel = (e: WheelEvent) => {
            if (reduced) return;
            const travel = measure();
            if (travel <= 16) return;

            const current = yRef.current;
            const atTop = current >= -2;
            const atBottom = current <= -travel + 2;
            const goingDown = e.deltaY > 0;
            const goingUp = e.deltaY < 0;

            if ((goingDown && atBottom) || (goingUp && atTop)) {
                edgeLock += Math.abs(e.deltaY);
                if (edgeLock > 28) {
                    setScrolling(false);
                    onEdgeRelease?.(goingDown ? "down" : "up");
                    return; // release page scroll → tools stage advances
                }
                e.preventDefault();
                e.stopPropagation();
                return;
            }

            edgeLock = 0;
            e.preventDefault();
            e.stopPropagation();
            setScrolling(true);
            tweenRef.current?.kill();
            applyY(
                gsap.utils.clamp(-travel, 0, current - e.deltaY * 1.15),
                travel,
                false,
            );
        };

        frame.addEventListener("pointerenter", onEnter);
        frame.addEventListener("pointermove", onMove);
        frame.addEventListener("pointerleave", onLeave);
        frame.addEventListener("wheel", onWheel, { passive: false });
        const ro = new ResizeObserver(refresh);
        ro.observe(frame);
        const t = window.setTimeout(refresh, 60);

        return () => {
            frame.removeEventListener("pointerenter", onEnter);
            frame.removeEventListener("pointermove", onMove);
            frame.removeEventListener("pointerleave", onLeave);
            frame.removeEventListener("wheel", onWheel);
            ro.disconnect();
            window.clearTimeout(t);
            tweenRef.current?.kill();
        };
    }, [active, mode, tool.slug, onEdgeRelease]);

    // Prefer live embed; if it fails to load, drop to mock scrub.
    useEffect(() => {
        if (mode !== "live" || !active) return;
        const id = window.setTimeout(() => {
            // Cross-origin iframes often blank under XFO — soft-fallback after a beat if user prefers scrub.
            // Keep live as default; user can toggle. Auto-fallback only on error via onError.
        }, 1500);
        return () => window.clearTimeout(id);
    }, [mode, active, href]);

    return (
        <div
            ref={frameRef}
            data-preview-frame
            className={`group/preview relative h-full min-h-48 overflow-hidden bg-ink ${
                mode === "mock"
                    ? "cursor-ns-resize touch-none"
                    : "cursor-pointer"
            }`}
            style={{ scrollbarWidth: "none" }}
        >
            {mode === "live" ? (
                <iframe
                    key={href}
                    src={href}
                    title={`${tool.name} live preview`}
                    className="preview-no-scrollbar absolute inset-0 h-full w-full border-0 bg-ink"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    onError={() => setMode("mock")}
                />
            ) : (
                <div
                    ref={shotRef}
                    className="absolute top-0 left-0 w-full will-change-transform"
                >
                    <PreviewCanvas kind={kind} tool={tool} tall />
                </div>
            )}

            <div className="pointer-events-none absolute top-3 left-3 z-2 flex flex-wrap gap-2">
                <span
                    className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-elev/95 px-2.5 py-0.5 font-mono text-2xs tracking-[0.14em] text-brand-ink uppercase ${
                        scrolling ? "scale-[1.03]" : ""
                    }`}
                >
                    <span className="relative flex h-1.5 w-1.5">
                        <span
                            className={`absolute inline-flex h-full w-full rounded-full bg-brand-500 opacity-60 ${
                                scrolling ? "animate-ping" : ""
                            }`}
                        />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand-500" />
                    </span>
                    Live preview
                </span>
            </div>

            <div className="pointer-events-none absolute inset-x-3 bottom-3 z-2 flex items-end justify-between gap-3">
                <div className="rounded-full border border-line bg-elev/95 px-3 py-1.5 font-mono text-[10px] tracking-[0.14em] uppercase">
                    {mode === "live" ? (
                        <span className="text-muted">
                            Open · wheel page to switch tools
                        </span>
                    ) : progress >= 0.98 ? (
                        <span className="text-brand-ink">
                            End · scroll for next tool
                        </span>
                    ) : scrolling ? (
                        <span className="text-brand-ink">
                            Cursor scroll · {Math.round(progress * 100)}%
                        </span>
                    ) : (
                        <span className="text-muted">
                            Move cursor / wheel to scroll
                        </span>
                    )}
                </div>
                <button
                    type="button"
                    className="pointer-events-auto rounded-full border border-line bg-elev/95 px-2.5 py-1 font-mono text-[9px] tracking-[0.12em] text-muted uppercase transition-colors hover:text-brand-ink"
                    onClick={() =>
                        setMode((m) => (m === "live" ? "mock" : "live"))
                    }
                >
                    {mode === "live" ? "Cursor scrub" : "Live embed"}
                </button>
            </div>
        </div>
    );
}

function PreviewCanvas({
    kind,
    tool,
    tall = false,
}: {
    kind: NonNullable<Tool["preview"]> | "generic";
    tool: Tool;
    tall?: boolean;
}) {
    if (kind === "map") {
        return (
            <div
                className={`bg-ink text-body ${tall ? "min-h-144" : "h-full min-h-48"}`}
            >
                <div
                    className="relative h-88 w-full"
                    style={{
                        background:
                            "radial-gradient(circle at 40% 45%, color-mix(in srgb, var(--brand-500) 35%, #1a2338), #0b1020 70%)",
                    }}
                >
                    <div
                        className="absolute inset-6 opacity-40"
                        style={{
                            backgroundImage:
                                "linear-gradient(color-mix(in srgb, #fff 12%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, #fff 12%, transparent) 1px, transparent 1px)",
                            backgroundSize: "28px 28px",
                        }}
                    />
                    <div className="absolute top-1/2 left-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-500 shadow-[0_0_0_8px_color-mix(in_srgb,var(--brand-500)_35%,transparent)]" />
                    <div className="absolute right-4 bottom-4 left-4 rounded-xl border border-line bg-elev/95 p-3 backdrop-blur">
                        <p className="font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
                            Live pin
                        </p>
                        <p className="mt-1 font-display text-sm font-semibold text-body">
                            {tool.name} · share link ready
                        </p>
                    </div>
                </div>
                <div className="space-y-3 border-t border-line p-4">
                    {tool.highlights.map((h) => (
                        <div
                            key={h}
                            className="rounded-xl border border-line bg-surface p-3 text-sm text-muted"
                        >
                            {h}
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (kind === "board") {
        return (
            <div
                className={`flex flex-col gap-4 bg-ink p-5 ${tall ? "min-h-136" : "h-full min-h-48"}`}
            >
                <div className="flex items-center justify-between">
                    <p className="font-display text-lg font-bold text-body">
                        You vs AI
                    </p>
                    <span className="rounded-full border border-brand-500/40 bg-brand-500/10 px-2 py-0.5 font-mono text-[10px] tracking-[0.12em] text-brand-ink uppercase">
                        Live
                    </span>
                </div>
                <div className="mx-auto grid aspect-square w-full max-w-60 grid-cols-3 gap-2">
                    {["X", "O", "X", "", "O", "", "", "", "X"].map((c, i) => (
                        <div
                            key={i}
                            className="flex items-center justify-center rounded-xl border border-line bg-surface font-display text-2xl font-bold text-brand-ink"
                        >
                            {c || <span className="opacity-0">·</span>}
                        </div>
                    ))}
                </div>
                <p className="text-center font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
                    Perfect minimax · Google login
                </p>
                {tall
                    ? tool.highlights.map((h) => (
                          <div
                              key={h}
                              className="rounded-xl border border-line bg-surface p-3 text-sm text-muted"
                          >
                              {h}
                          </div>
                      ))
                    : null}
            </div>
        );
    }

    if (kind === "feed") {
        return (
            <div
                className={`flex flex-col gap-2.5 bg-ink p-4 ${tall ? "min-h-160" : "h-full min-h-48 overflow-hidden"}`}
            >
                <p className="font-display text-base font-bold text-body">
                    Feed
                </p>
                {(tall ? [0, 1, 2, 3, 4, 5] : [0, 1, 2]).map((i) => (
                    <div
                        key={i}
                        className="rounded-xl border border-line bg-surface p-3"
                        style={{ opacity: 1 - i * 0.1 }}
                    >
                        <div className="mb-2 flex items-center gap-2">
                            <span className="h-7 w-7 rounded-full bg-brand-500/30" />
                            <span className="h-2 w-24 rounded bg-line" />
                        </div>
                        <div className="space-y-1.5">
                            <div className="h-2 w-full rounded bg-line" />
                            <div className="h-2 w-4/5 max-w-[80%] rounded bg-line" />
                        </div>
                        <div className="mt-2 flex gap-3 font-mono text-[10px] tracking-[0.12em] text-muted uppercase">
                            <span>Like</span>
                            <span>Comment</span>
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    if (kind === "canvas") {
        return (
            <div
                className={`bg-ink text-body ${tall ? "min-h-136" : "h-full min-h-48"}`}
            >
                <div className="flex h-8 items-center gap-2 border-b border-line bg-elev px-3">
                    <span className="h-2 w-2 rounded-full bg-brand-500" />
                    <span className="font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
                        Studio
                    </span>
                </div>
                <div className="grid min-h-44 grid-cols-[2.25rem_1fr_4.75rem]">
                    <div className="flex flex-col gap-1 border-r border-line bg-elev p-1">
                        {["✥", "⬚", "✎", "▣"].map((icon) => (
                            <span
                                key={icon}
                                className="grid h-6 place-items-center rounded border border-line bg-surface font-mono text-[9px] text-brand-ink"
                            >
                                {icon}
                            </span>
                        ))}
                    </div>
                    <div
                        className="relative"
                        style={{
                            background:
                                "linear-gradient(135deg, color-mix(in srgb, var(--brand-500) 28%, #121826), #07090f 70%)",
                        }}
                    >
                        <div className="absolute inset-4 rounded-md border border-line bg-surface/35" />
                    </div>
                    <div className="space-y-1.5 border-l border-line bg-elev p-1.5">
                        {["BG", "L1", "Tx"].map((name) => (
                            <div
                                key={name}
                                className="rounded border border-line bg-surface px-1.5 py-1 font-mono text-[8px] text-muted"
                            >
                                {name}
                            </div>
                        ))}
                    </div>
                </div>
                {tall ? (
                    <div className="space-y-2 border-t border-line p-4">
                        {tool.highlights.map((h) => (
                            <div
                                key={h}
                                className="rounded-xl border border-line bg-surface p-3 text-sm text-muted"
                            >
                                {h}
                            </div>
                        ))}
                    </div>
                ) : null}
            </div>
        );
    }

    if (kind === "grid") {
        const cells = [
            5, 3, 0, 0, 7, 0, 0, 0, 0, 6, 0, 0, 1, 9, 5, 0, 0, 0, 0, 9, 8, 0, 0,
            0, 0, 6, 0, 8, 0, 0, 0, 6, 0, 0, 0, 3, 4, 0, 0, 8, 0, 3, 0, 0, 1, 7,
            0, 0, 0, 2, 0, 0, 0, 6, 0, 6, 0, 0, 0, 0, 2, 8, 0, 0, 0, 0, 4, 1, 9,
            0, 0, 5, 0, 0, 0, 0, 8, 0, 0, 7, 9,
        ];
        return (
            <div
                className={`flex flex-col gap-3 bg-ink p-4 ${tall ? "min-h-136" : "h-full min-h-48"}`}
            >
                <div className="flex items-center justify-between">
                    <p className="font-display text-lg font-bold text-body">
                        {tool.name}
                    </p>
                    <span className="rounded-full border border-brand-500/40 bg-brand-500/10 px-2 py-0.5 font-mono text-[10px] tracking-[0.12em] text-brand-ink uppercase">
                        0/3
                    </span>
                </div>
                <div className="mx-auto grid aspect-square w-full max-w-56 grid-cols-9 gap-px rounded-md border-2 border-line bg-line p-px">
                    {cells.map((n, i) => (
                        <div
                            key={i}
                            className="flex aspect-square items-center justify-center bg-surface font-mono text-[9px] font-semibold text-brand-ink"
                        >
                            {n || ""}
                        </div>
                    ))}
                </div>
                {tall
                    ? tool.highlights.map((h) => (
                          <div
                              key={h}
                              className="rounded-xl border border-line bg-surface p-3 text-sm text-muted"
                          >
                              {h}
                          </div>
                      ))
                    : null}
            </div>
        );
    }

    return (
        <div
            className={`flex flex-col justify-between bg-ink p-5 ${tall ? "min-h-128" : "h-full min-h-48"}`}
        >
            <span className="rounded-full border border-brand-500/35 bg-brand-500/10 px-3 py-1 font-mono text-2xs tracking-[0.14em] text-brand-ink uppercase">
                {tool.status}
            </span>
            <div>
                <p className="font-display text-3xl font-bold text-body">
                    {tool.name}
                </p>
                <ul className="mt-4 space-y-2">
                    {tool.highlights.slice(0, tall ? 6 : 3).map((h) => (
                        <li key={h} className="flex gap-2 text-sm text-muted">
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                            {h}
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}
