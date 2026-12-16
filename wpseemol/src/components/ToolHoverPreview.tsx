"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { toolHref, type Tool } from "@/lib/tools";
import { ArrowUpRightIcon } from "@/components/Icons";
import FlairButton from "@/components/FlairButton";

gsap.registerPlugin(useGSAP);

function hostLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.replace(/^https?:\/\//, "");
  }
}

/** Tall illustrative page users can wheel-scrub (projects-card pattern). */
function ToolMockScrollBody({ tool }: { tool: Tool }) {
  const kind = tool.preview || "generic";

  if (kind === "map") {
    return (
      <div className="bg-ink text-body">
        <div
          className="relative h-[26rem] w-full"
          style={{
            background:
              "radial-gradient(circle at 42% 40%, color-mix(in srgb, var(--brand-500) 40%, #1a2338), #070913 72%)",
          }}
        >
          <div
            className="absolute inset-8 opacity-35"
            style={{
              backgroundImage:
                "linear-gradient(color-mix(in srgb, #fff 12%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, #fff 12%, transparent) 1px, transparent 1px)",
              backgroundSize: "28px 28px",
            }}
          />
          <div className="absolute top-1/2 left-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-500 shadow-[0_0_0_10px_color-mix(in_srgb,var(--brand-500)_30%,transparent)]" />
          <div className="absolute inset-x-4 bottom-4 rounded-xl border border-line bg-elev/95 p-4 backdrop-blur">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
              Live pin
            </p>
            <p className="mt-1 font-display text-lg font-semibold">
              {tool.name} · share link ready
            </p>
            <p className="mt-2 text-sm text-muted">{tool.description}</p>
          </div>
        </div>
        <div className="space-y-4 border-t border-line p-5">
          {tool.highlights.map((h) => (
            <div
              key={h}
              className="rounded-xl border border-line bg-surface p-4 text-sm text-muted"
            >
              {h}
            </div>
          ))}
          <div className="rounded-xl border border-dashed border-line p-4 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
            Open live tool for the real map
          </div>
        </div>
      </div>
    );
  }

  if (kind === "board") {
    return (
      <div className="bg-ink p-5 text-body">
        <div className="flex items-center justify-between">
          <p className="font-display text-xl font-bold">You vs AI</p>
          <span className="rounded-full border border-brand-500/40 bg-brand-500/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-brand-ink">
            Live
          </span>
        </div>
        <div className="mx-auto mt-6 grid aspect-square w-full max-w-[16rem] grid-cols-3 gap-2">
          {["X", "O", "X", "", "O", "", "", "", "X"].map((c, i) => (
            <div
              key={i}
              className="flex items-center justify-center rounded-xl border border-line bg-surface font-display text-2xl font-bold text-brand-ink"
            >
              {c || <span className="opacity-0">·</span>}
            </div>
          ))}
        </div>
        <p className="mt-5 text-center font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
          Perfect minimax · Google login
        </p>
        <div className="mt-8 space-y-3">
          {tool.highlights.map((h) => (
            <div
              key={h}
              className="rounded-xl border border-line bg-surface p-4 text-sm text-muted"
            >
              {h}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === "feed") {
    return (
      <div className="space-y-3 bg-ink p-4 text-body">
        <p className="font-display text-lg font-bold">Feed</p>
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-line bg-surface p-3"
            style={{ opacity: 1 - i * 0.08 }}
          >
            <div className="mb-2 flex items-center gap-2">
              <span className="h-8 w-8 rounded-full bg-brand-500/30" />
              <span className="h-2 w-28 rounded bg-line" />
            </div>
            <div className="space-y-1.5">
              <div className="h-2 w-full rounded bg-line" />
              <div className="h-2 w-4/5 max-w-[80%] rounded bg-line" />
            </div>
            <div className="mt-3 flex gap-3 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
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
      <div className="bg-ink text-body">
        <div className="flex h-9 items-center gap-2 border-b border-line bg-elev px-3">
          <span className="h-2 w-2 rounded-full bg-brand-500" />
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
            Studio · layers
          </span>
        </div>
        <div className="grid grid-cols-[2.5rem_1fr_5.5rem]">
          <div className="flex flex-col gap-1 border-r border-line bg-elev p-1.5">
            {["✥", "⬚", "✎", "▣", "T"].map((icon) => (
              <span
                key={icon}
                className="grid h-7 place-items-center rounded-md border border-line bg-surface font-mono text-[10px] text-brand-ink"
              >
                {icon}
              </span>
            ))}
          </div>
          <div
            className="relative min-h-[16rem]"
            style={{
              background:
                "linear-gradient(135deg, color-mix(in srgb, var(--brand-500) 28%, #121826), #07090f 70%)",
            }}
          >
            <div className="absolute inset-6 rounded-lg border border-line bg-surface/40 shadow-lg backdrop-blur-sm" />
            <p className="absolute right-4 bottom-4 left-4 font-display text-sm font-semibold">
              {tool.name}
            </p>
          </div>
          <div className="space-y-2 border-l border-line bg-elev p-2">
            {["Background", "Layer 1", "Text"].map((name, i) => (
              <div
                key={name}
                className="rounded-md border border-line bg-surface px-2 py-1.5 font-mono text-[9px] text-muted"
                style={{ opacity: 1 - i * 0.15 }}
              >
                {name}
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-3 border-t border-line p-4">
          {tool.highlights.map((h) => (
            <div
              key={h}
              className="rounded-xl border border-line bg-surface p-4 text-sm text-muted"
            >
              {h}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === "grid") {
    const cells = [
      5, 3, 0, 0, 7, 0, 0, 0, 0, 6, 0, 0, 1, 9, 5, 0, 0, 0, 0, 9, 8, 0, 0, 0, 0,
      6, 0, 8, 0, 0, 0, 6, 0, 0, 0, 3, 4, 0, 0, 8, 0, 3, 0, 0, 1, 7, 0, 0, 0, 2,
      0, 0, 0, 6, 0, 6, 0, 0, 0, 0, 2, 8, 0, 0, 0, 0, 4, 1, 9, 0, 0, 5, 0, 0, 0,
      0, 8, 0, 0, 7, 9,
    ];
    return (
      <div className="bg-ink p-5 text-body">
        <div className="flex items-center justify-between">
          <p className="font-display text-xl font-bold">{tool.name}</p>
          <span className="rounded-full border border-brand-500/40 bg-brand-500/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-brand-ink">
            0/3
          </span>
        </div>
        <div className="mx-auto mt-5 grid aspect-square w-full max-w-[16rem] grid-cols-9 gap-px rounded-lg border-2 border-line bg-line p-px">
          {cells.map((n, i) => {
            const r = Math.floor(i / 9);
            const c = i % 9;
            const thickR = r % 3 === 0 && r !== 0;
            const thickC = c % 3 === 0 && c !== 0;
            return (
              <div
                key={i}
                className={`flex aspect-square items-center justify-center bg-surface font-mono text-[10px] font-semibold text-brand-ink ${
                  thickR ? "border-t border-line" : ""
                } ${thickC ? "border-l border-line" : ""}`}
              >
                {n || ""}
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-center font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
          Easy → Medium → Hard · first-solver
        </p>
        <div className="mt-6 space-y-3">
          {tool.highlights.map((h) => (
            <div
              key={h}
              className="rounded-xl border border-line bg-surface p-4 text-sm text-muted"
            >
              {h}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 bg-ink p-5 text-body">
      <p className="font-display text-3xl font-bold">{tool.name}</p>
      <p className="text-sm text-muted">{tool.description}</p>
      {tool.highlights.map((h) => (
        <div
          key={h}
          className="rounded-xl border border-line bg-surface p-4 text-sm text-muted"
        >
          {h}
        </div>
      ))}
    </div>
  );
}

/**
 * Wheel-isolated preview frame.
 * Prefer live iframe; fall back to tall mock scrub if embed is blocked.
 */
function PreviewScroller({
  tool,
  href,
}: {
  tool: Tool;
  href: string;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const shotRef = useRef<HTMLDivElement>(null);
  const travelRef = useRef(0);
  const yRef = useRef(0);
  const tweenRef = useRef<gsap.core.Tween | null>(null);
  const [progress, setProgress] = useState(0);
  const [scrolling, setScrolling] = useState(false);
  // Mock scrub is the reliable wheel UX (matches /projects); live embed optional.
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
      setProgress(travel > 0 ? Math.min(1, Math.abs(clamped) / travel) : 0);
      return;
    }
    tweenRef.current?.kill();
    tweenRef.current = gsap.to(shot, {
      y: clamped,
      duration: 0.4,
      ease: "power3.out",
      onUpdate: () => {
        const cy = Number(gsap.getProperty(shot, "y")) || 0;
        yRef.current = cy;
        setProgress(travel > 0 ? Math.min(1, Math.abs(cy) / travel) : 0);
      },
    });
  };

  // Live iframe uses native scroll — no transform scrub.
  // Mock mode uses GSAP scrub with edge release.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;

    if (mode === "live") {
      // Let the iframe own the wheel; stop page scroll only while over frame chrome.
      const onWheel = (e: WheelEvent) => {
        const t = e.target as HTMLElement | null;
        if (t?.tagName === "IFRAME") return;
        // Over badge/chrome — don't yank the page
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

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let edgeLock = 0;

    const refresh = () => applyY(yRef.current, measure());

    const onMove = (e: PointerEvent) => {
      if (reduced) return;
      const travel = measure();
      if (travel <= 16) return;
      const rect = frame.getBoundingClientRect();
      if (rect.height <= 0) return;
      setScrolling(true);
      const ratio = gsap.utils.clamp(0, 1, (e.clientY - rect.top) / rect.height);
      const eased = ratio * ratio * (3 - 2 * ratio);
      applyY(-travel * eased, travel);
      edgeLock = 0;
    };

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
          return;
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

    frame.addEventListener("pointermove", onMove);
    frame.addEventListener("wheel", onWheel, { passive: false });
    const ro = new ResizeObserver(refresh);
    ro.observe(frame);
    const t = window.setTimeout(refresh, 60);

    return () => {
      frame.removeEventListener("pointermove", onMove);
      frame.removeEventListener("wheel", onWheel);
      ro.disconnect();
      window.clearTimeout(t);
      tweenRef.current?.kill();
    };
  }, [tool.slug, mode]);

  // If the live embed stays blank (XFO), fall back to mock after a beat.
  useEffect(() => {
    if (mode !== "live") return;
    const id = window.setTimeout(() => {
      try {
        const iframe = frameRef.current?.querySelector("iframe");
        if (!iframe) return;
        // Cross-origin access throws — treat as ok (page likely painted).
        void iframe.contentDocument;
      } catch {
        // reachable same-origin only
      }
    }, 1200);
    return () => window.clearTimeout(id);
  }, [mode, href]);

  return (
    <div
      ref={frameRef}
      data-preview-frame
      className={`group/preview relative h-full min-h-[14rem] overflow-hidden bg-surface ${
        mode === "mock" ? "cursor-ns-resize touch-none" : ""
      }`}
    >
      {mode === "live" ? (
        <iframe
          key={href}
          src={href}
          title={`${tool.name} live preview`}
          className="absolute inset-0 h-full w-full border-0 bg-ink"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          onError={() => setMode("mock")}
        />
      ) : (
        <div
          ref={shotRef}
          className="absolute left-0 top-0 w-full will-change-transform"
        >
          <ToolMockScrollBody tool={tool} />
        </div>
      )}

      <div className="pointer-events-none absolute left-3 top-3 z-2 flex flex-wrap gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-elev/95 px-2.5 py-0.5 font-mono text-2xs uppercase tracking-[0.14em] text-brand-ink shadow-[0_0_0_1px_color-mix(in_oklab,var(--brand-500)_20%,transparent)] transition-[box-shadow,transform] duration-300 ${
            scrolling
              ? "scale-[1.03] shadow-[0_0_18px_-4px_rgb(var(--c-glow-a)/0.65)]"
              : ""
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
        <div
          className={`rounded-full border border-line bg-elev/95 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-[opacity,border-color,box-shadow] duration-300 ${
            mode === "mock" && progress >= 0.98
              ? "border-[color-mix(in_oklab,var(--brand-500)_55%,transparent)] shadow-[0_0_20px_-6px_rgb(var(--c-glow-a)/0.7)]"
              : ""
          }`}
        >
          {mode === "live" ? (
            <span className="text-muted">Wheel to scroll preview</span>
          ) : progress >= 0.98 ? (
            <span className="text-brand-ink">End of preview</span>
          ) : scrolling ? (
            <span className="inline-flex items-center gap-2 text-brand-ink">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
              Scrolling · {Math.round(progress * 100)}%
            </span>
          ) : (
            <span className="text-muted">Wheel to scroll preview</span>
          )}
        </div>

        <button
          type="button"
          className="pointer-events-auto rounded-full border border-line bg-elev/95 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-muted transition-colors hover:text-brand-ink"
          onClick={() => setMode((m) => (m === "live" ? "mock" : "live"))}
        >
          {mode === "live" ? "Cursor scrub" : "Live embed"}
        </button>
      </div>
    </div>
  );
}

export default function ToolHoverPreview({
  tool,
  open,
  style,
  onPointerEnter,
  onPointerLeave,
}: {
  tool: Tool | null;
  open: boolean;
  style?: CSSProperties;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const href = tool ? toolHref(tool) : "";

  useGSAP(
    () => {
      const card = cardRef.current;
      if (!card) return;

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.set(card, {
          autoAlpha: open && tool ? 1 : 0,
          y: 0,
          scale: 1,
        });
        return;
      }

      if (open && tool) {
        gsap.fromTo(
          card,
          { autoAlpha: 0, y: 16, scale: 0.96 },
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.38,
            ease: "power3.out",
            overwrite: "auto",
          },
        );
      } else {
        gsap.to(card, {
          autoAlpha: 0,
          y: 10,
          scale: 0.98,
          duration: 0.28,
          ease: "power2.in",
          overwrite: "auto",
        });
      }
    },
    { dependencies: [open, tool?.slug], revertOnUpdate: false },
  );

  useGSAP(
    () => {
      const card = cardRef.current;
      if (!card || !tool || !open) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const body = card.querySelector("[data-preview-body]");
      if (!body) return;
      gsap.fromTo(
        body,
        { autoAlpha: 0.4, y: 8 },
        { autoAlpha: 1, y: 0, duration: 0.3, ease: "power2.out" },
      );
    },
    { dependencies: [tool?.slug], revertOnUpdate: false },
  );

  return (
    <div
      ref={cardRef}
      role="dialog"
      aria-label={tool ? `${tool.name} live preview` : undefined}
      aria-hidden={!open || !tool}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      className={`z-20 flex w-[min(100%,22rem)] flex-col overflow-hidden rounded-2xl border border-line bg-elev shadow-[0_28px_70px_-28px_rgb(0_0_0_/0.65)] sm:w-[24rem] lg:w-[26rem] ${
        !open || !tool ? "pointer-events-none" : ""
      }`}
      style={{
        opacity: 0,
        ...style,
      }}
    >
      {tool ? (
        <>
          <div className="flex items-center gap-2 border-b border-line bg-surface px-3 py-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[color-mix(in_srgb,var(--danger)_70%,#999)]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[color-mix(in_srgb,#e8b84a_80%,#999)]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[color-mix(in_srgb,var(--signal)_70%,#999)]" />
            <div className="ml-1 min-w-0 flex-1 truncate rounded-md border border-line bg-elev px-2.5 py-1 font-mono text-[10px] text-muted">
              {hostLabel(href)}
            </div>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-brand-ink transition-colors hover:text-accent-500"
            >
              Open live tool
              <ArrowUpRightIcon width={12} height={12} />
            </a>
          </div>

          <div data-preview-body className="relative aspect-[16/10] w-full">
            <div className="absolute inset-0">
              <PreviewScroller key={tool.slug} tool={tool} href={href} />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

export function ToolMobilePreview({
  tool,
  onClose,
}: {
  tool: Tool;
  onClose: () => void;
}) {
  const href = toolHref(tool);
  const sheetRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = sheetRef.current;
      if (!el) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.set(el, { autoAlpha: 1, y: 0 });
        return;
      }
      gsap.fromTo(
        el,
        { autoAlpha: 0, y: 40 },
        { autoAlpha: 1, y: 0, duration: 0.4, ease: "power3.out" },
      );
    },
    { dependencies: [tool.slug] },
  );

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-50 p-3 md:hidden"
      role="dialog"
      aria-modal
      aria-label={`${tool.name} preview`}
    >
      <button
        type="button"
        className="absolute inset-0 -z-1 bg-ink/50 backdrop-blur-[2px]"
        aria-label="Close preview"
        onClick={onClose}
      />
      <div
        ref={sheetRef}
        className="overflow-hidden rounded-2xl border border-line bg-elev shadow-[0_-20px_50px_-20px_rgb(0_0_0_/0.55)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <p className="font-display text-base font-bold">{tool.name}</p>
          <div className="flex items-center gap-2">
            <FlairButton
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              variant="ghost"
              className="px-3! py-1.5! text-xs!"
            >
              Open
              <ArrowUpRightIcon width={12} height={12} />
            </FlairButton>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-line px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted"
            >
              Close
            </button>
          </div>
        </div>
        <div className="relative h-[min(52vh,22rem)]">
          <PreviewScroller tool={tool} href={href} />
        </div>
      </div>
    </div>
  );
}
