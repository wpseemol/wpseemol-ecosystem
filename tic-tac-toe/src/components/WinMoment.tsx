"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { FlairButton } from "@/components/FlairButton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";

export type Outcome = "you" | "ai" | "opponent" | "draw";

export type MatchTally = {
  wins: number;
  losses: number;
  draws: number;
  /** Consecutive wins ending with this match (0 when it wasn't a win). */
  streak: number;
};

type Props = {
  open: boolean;
  /** Changes per match so the countdown and confetti restart. */
  matchKey: string;
  outcome: Outcome;
  opponentLabel: string;
  moves: number;
  durationSec: number;
  tally: MatchTally | null;
  /** What the tally covers, shown after the match stats. */
  tallyNote?: string;
  /** Auto-start the next round when the countdown ends (vs AI / AI channel). */
  autoNext: boolean;
  seconds?: number;
  nextLabel: string;
  nextBusy?: boolean;
  onNext?: () => void;
  onClose: () => void;
  /** Extra actions (rematch challenge, share) for online games. */
  actions?: ReactNode;
};

const COPY: Record<Outcome, { kicker: string; title: string; sub: (o: string) => string }> = {
  you: { kicker: "Victory", title: "You win!", sub: (o) => `Three in a row — ${o} never saw it coming.` },
  ai: { kicker: "Defeat", title: "AI wins", sub: () => "So close. Run it back and take the next one." },
  opponent: { kicker: "Defeat", title: `They win`, sub: (o) => `${o} took this one — next round's yours.` },
  draw: { kicker: "Stalemate", title: "It's a draw!", sub: () => "Perfectly matched. One more to settle it?" },
};

const COLORS = ["#1b63ff", "#7aa5ff", "#ffffff", "#2f9e6b", "#f5b73b", "#ff6b8b"];

const PIECES = Array.from({ length: 64 }, (_, i) => {
  const a = (i * 7919) % 100;
  const b = (i * 104729) % 100;
  const c = (i * 15485863) % 100;
  return {
    x: `${(i * 100) / 64 + (a % 3)}%`,
    dx: `${(b - 50) * 2.4}px`,
    rot: `${(c - 50) * 14}deg`,
    delay: `${(a % 18) * 55}ms`,
    dur: `${2400 + (b % 20) * 90}ms`,
    w: `${6 + (c % 6)}px`,
    h: `${9 + (a % 9)}px`,
    color: COLORS[i % COLORS.length]!,
  };
});

function Confetti() {
  if (typeof document === "undefined") return null;
  return createPortal(
    <div aria-hidden className="pointer-events-none fixed inset-0 z-1250 overflow-hidden">
      {PIECES.map((p, i) => (
        <span
          key={i}
          className="win-confetti"
          style={
            {
              "--x": p.x,
              "--dx": p.dx,
              "--rot": p.rot,
              "--delay": p.delay,
              "--dur": p.dur,
              "--w": p.w,
              "--h": p.h,
              "--c": p.color,
            } as CSSProperties
          }
        />
      ))}
    </div>,
    document.body,
  );
}

function Emblem({ outcome }: { outcome: Outcome }) {
  const win = outcome === "you";
  const draw = outcome === "draw";
  return (
    <div className="relative mx-auto grid size-28 place-items-center">
      {win ? (
        <>
          <span className="win-ring absolute inset-0 rounded-full border-2 border-brand-400/60" />
          <span
            className="win-ring absolute inset-0 rounded-full border-2 border-brand-400/40"
            style={{ animationDelay: "0.8s" }}
          />
        </>
      ) : null}
      <span
        className={`win-pop grid size-24 place-items-center rounded-full ring-4 ring-white/10 ${
          win
            ? "bg-linear-to-br from-brand-400 via-brand-500 to-brand-700 text-white shadow-[0_20px_50px_-12px_rgb(27_99_255/0.75)]"
            : draw
              ? "border border-line bg-surface text-brand-ink"
              : "border border-line bg-surface text-muted"
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className="size-12"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          {win ? (
            <>
              <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
              <path d="M16 6h3v1.5A3.5 3.5 0 0 1 15.6 11M8 6H5v1.5A3.5 3.5 0 0 0 8.4 11" />
              <path d="M12 13v3M8.5 20h7M10 16h4l.5 4h-5l.5-4Z" />
            </>
          ) : draw ? (
            <>
              <path d="M4 8h16M4 16h16" />
              <circle cx="12" cy="12" r="9" />
            </>
          ) : (
            <>
              <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3Z" />
              <path d="M9.5 10.5 14.5 15.5M14.5 10.5 9.5 15.5" />
            </>
          )}
        </svg>
      </span>
    </div>
  );
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Keyed by match, so the countdown state starts fresh for every game. */
function Body({
  outcome,
  opponentLabel,
  moves,
  durationSec,
  tally,
  tallyNote = "recent games",
  autoNext,
  seconds,
  nextLabel,
  nextBusy,
  onNext,
  onClose,
  actions,
}: Omit<Props, "open" | "matchKey"> & { seconds: number }) {
  const copy = COPY[outcome];
  const win = outcome === "you";
  const [left, setLeft] = useState(seconds);
  const [paused, setPaused] = useState(false);
  const fired = useRef(false);
  const counting = autoNext && Boolean(onNext) && !paused && !nextBusy;

  useEffect(() => {
    if (win && typeof navigator !== "undefined") navigator.vibrate?.([40, 50, 90]);
  }, [win]);

  useEffect(() => {
    if (!counting) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setLeft((s) => {
        const next = Math.max(0, s - 1);
        if (next === 0 && !fired.current) {
          fired.current = true;
          window.setTimeout(() => onNext?.(), 0);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [counting, onNext]);

  return (
    <>
      {win ? <Confetti /> : null}
      <div className="relative overflow-hidden px-5 pt-4 pb-5 text-center sm:px-8 sm:pt-8">
        {win ? (
          <div
            aria-hidden
            className="win-rays pointer-events-none absolute top-0 left-1/2 size-96 -translate-x-1/2 -translate-y-1/3 opacity-60"
          />
        ) : null}
        <Emblem outcome={outcome} />

        <p
          className={`relative mt-4 font-mono text-2xs font-semibold tracking-widest uppercase ${
            win ? "text-brand-ink" : "text-muted"
          }`}
        >
          {copy.kicker}
          {win && tally && tally.streak >= 2 ? ` · ${tally.streak} win streak 🔥` : ""}
        </p>
        <DialogTitle className="relative mt-1 text-3xl font-extrabold sm:text-4xl">
          {copy.title}
        </DialogTitle>
        <DialogDescription className="relative mt-1.5 text-sm">
          {copy.sub(opponentLabel)}
        </DialogDescription>

        {tally ? (
          <div className="win-rise relative mt-5 grid grid-cols-3 overflow-hidden rounded-2xl border border-line bg-surface">
            {(
              [
                ["You", tally.wins, "text-brand-ink"],
                ["Draws", tally.draws, "text-body"],
                [opponentLabel, tally.losses, "text-body"],
              ] as const
            ).map(([label, n, tone], i) => (
              <div key={i} className={`px-2 py-3 ${i === 1 ? "border-x border-line" : ""}`}>
                <p className={`font-display text-3xl font-extrabold tabular-nums ${tone}`}>{n}</p>
                <p className="truncate font-mono text-2xs tracking-wider text-muted uppercase">
                  {label}
                </p>
              </div>
            ))}
          </div>
        ) : null}

        <p className="relative mt-3 font-mono text-2xs text-muted">
          {moves} moves · {formatClock(durationSec)} match
          {tally ? ` · ${tallyNote}` : ""}
        </p>

        {counting ? (
          <div className="relative mt-4">
            <div className="h-1.5 overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-brand-500 transition-[width] duration-1000 ease-linear"
                style={{ width: `${((seconds - left) / seconds) * 100}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-body/80" aria-live="polite">
              Next round starts in <strong className="tabular-nums">{left}s</strong>
              {" · "}
              <button
                type="button"
                onClick={() => setPaused(true)}
                className="rounded-full border border-line px-2 py-0.5 font-semibold text-body transition-colors hover:border-brand-400"
              >
                Wait
              </button>
            </p>
          </div>
        ) : null}

        {actions ? <div className="relative mt-4 flex flex-wrap justify-center gap-2">{actions}</div> : null}
      </div>

      <DialogFooter>
        <FlairButton type="button" variant="ghost" className="w-full sm:w-auto" onClick={onClose}>
          View board
        </FlairButton>
        {onNext ? (
          <FlairButton
            type="button"
            variant="primary"
            className="w-full sm:w-auto"
            disabled={nextBusy}
            onClick={onNext}
          >
            {nextBusy ? "Starting…" : nextLabel}
          </FlairButton>
        ) : null}
      </DialogFooter>
    </>
  );
}

export function WinMoment({ open, matchKey, seconds = 6, onClose, ...rest }: Props) {
  return (
    <Dialog open={open} onOpenChange={(v) => (!v ? onClose() : undefined)}>
      {open ? (
        <DialogContent size="sm">
          <Body key={matchKey} seconds={seconds} onClose={onClose} {...rest} />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
