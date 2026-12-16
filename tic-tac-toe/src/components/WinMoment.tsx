"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";

type Outcome = "you" | "ai" | "opponent" | "draw";

type Props = {
  open: boolean;
  outcome: Outcome;
  seconds?: number;
  rematchLabel?: string;
  rematchBusy?: boolean;
  onRematch?: () => void;
  onDone?: () => void;
  onDismiss?: () => void;
};

const COPY: Record<Outcome, { title: string; sub: string }> = {
  you: { title: "You win!", sub: "Nice finish — enjoy the moment." },
  ai: { title: "AI wins", sub: "Close one — rematch when you're ready." },
  opponent: { title: "Opponent wins", sub: "Good fight — next round's yours." },
  draw: { title: "Draw!", sub: "Even match — rematch to settle it." },
};

function Burst({ seed }: { seed: number }) {
  const bits = useMemo(() => {
    const out: {
      id: number;
      x: number;
      y: number;
      rot: number;
      delay: number;
      size: number;
      hue: number;
    }[] = [];
    for (let i = 0; i < 28; i++) {
      const t = ((seed * 17 + i * 47) % 1000) / 1000;
      const angle = t * Math.PI * 2;
      const dist = 42 + ((seed + i * 13) % 48);
      out.push({
        id: i,
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist * 0.85,
        rot: ((seed + i * 29) % 360) - 180,
        delay: (i % 8) * 0.04,
        size: 6 + (i % 5),
        hue: [210, 198, 230, 185, 250][i % 5]!,
      });
    }
    return out;
  }, [seed]);

  return (
    <div className="win-burst pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {bits.map((b) => (
        <span
          key={b.id}
          className="win-burst__bit"
          style={
            {
              "--dx": `${b.x}px`,
              "--dy": `${b.y}px`,
              "--rot": `${b.rot}deg`,
              "--delay": `${b.delay}s`,
              "--size": `${b.size}px`,
              "--hue": String(b.hue),
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function WinMoment({
  open,
  outcome,
  seconds = 5,
  rematchLabel = "Start new game",
  rematchBusy,
  onRematch,
  onDone,
  onDismiss,
}: Props) {
  const [left, setLeft] = useState(seconds);
  const [elapsedMs, setElapsedMs] = useState(0);
  const copy = COPY[outcome];
  const seed = useMemo(
    () => (open ? Date.now() % 10000 : 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, outcome],
  );

  useEffect(() => {
    if (!open) return;
    setLeft(seconds);
    setElapsedMs(0);
    const started = Date.now();
    const tick = window.setInterval(() => {
      const ms = Date.now() - started;
      setElapsedMs(ms);
      const remain = Math.max(0, seconds - Math.floor(ms / 1000));
      setLeft(remain);
      if (ms >= seconds * 1000) {
        window.clearInterval(tick);
        onDone?.();
      }
    }, 50);
    return () => window.clearInterval(tick);
  }, [open, seconds, onDone]);

  if (!open) return null;

  const elapsedSec = (elapsedMs / 1000).toFixed(1);
  const flash = left > 0 ? left : 1;

  return (
    <div
      className="win-moment fixed inset-0 z-50 flex items-center justify-center px-4"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
    >
      <button
        type="button"
        className="absolute inset-0 bg-[color-mix(in_srgb,var(--ink)_55%,transparent)] backdrop-blur-[2px]"
        aria-label="Dismiss celebration"
        onClick={onDismiss}
      />

      <div className="win-moment__card relative w-full max-w-sm overflow-hidden rounded-card border border-brand-400/40 bg-elev px-6 py-8 text-center shadow-lg">
        <Burst seed={seed} />

        <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
          Match over
        </p>
        <p className="win-moment__title mt-2 font-display text-3xl font-bold tracking-tight text-brand-ink sm:text-4xl">
          {copy.title}
        </p>
        <p className="mt-2 text-sm text-muted">{copy.sub}</p>

        <div className="mt-6 flex flex-col items-center gap-2">
          <div
            key={flash}
            className="win-moment__count font-display text-5xl font-bold tabular-nums text-brand-400"
            aria-live="polite"
          >
            {flash}
          </div>
          <p className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
            Time {elapsedSec}s · closes in {left}s
          </p>
          <div className="mt-1 h-1 w-40 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-brand-400 transition-[width] duration-75 ease-linear"
              style={{
                width: `${Math.min(100, (elapsedMs / (seconds * 1000)) * 100)}%`,
              }}
            />
          </div>
        </div>

        <div className="relative z-10 mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          {onRematch ? (
            <button
              type="button"
              disabled={rematchBusy}
              onClick={onRematch}
              className="min-h-11 rounded-full border border-brand-400 bg-brand-500 px-5 text-sm font-medium text-white transition enabled:hover:brightness-110 disabled:opacity-50"
            >
              {rematchBusy ? "Starting…" : rematchLabel}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-11 rounded-full border border-line bg-surface px-5 text-sm text-body transition hover:border-brand-400"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
