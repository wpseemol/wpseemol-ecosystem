"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FlairButton } from "@/components/FlairButton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  IconBolt,
  IconClock,
  IconFlag,
  IconHeart,
  IconTrophy,
} from "@/components/sudoku/icons";
import type { PublicSudokuGame } from "@/lib/api-client";
import { displayName } from "@/lib/auth";

type Props = {
  /** The solved game to celebrate; `null` keeps the popup closed. */
  game: PublicSudokuGame | null;
  monthRank: number | null;
  monthPoints: number | null;
  onNext: () => void;
  onClose: () => void;
};

const COLORS = ["#1b63ff", "#7aa5ff", "#ffffff", "#2f9e6b", "#f5b73b", "#ff6b8b"];

// Deterministic (no Math.random in render): 64 pieces spread across the width.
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

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function Confetti() {
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-1250 overflow-hidden"
    >
      {PIECES.map((p, i) => (
        <span
          key={i}
          className="sd-confetti"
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
            } as React.CSSProperties
          }
        />
      ))}
    </div>,
    document.body,
  );
}

export function WinCelebration({
  game,
  monthRank,
  monthPoints,
  onNext,
  onClose,
}: Props) {
  const open = game != null;
  const target = game?.pointsAwarded ?? 0;
  const gameId = game?.id;
  const [shown, setShown] = useState(0);

  // Count the points up from 0, and buzz on phones.
  useEffect(() => {
    if (!gameId) return;
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate?.([40, 50, 90]);
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 1400);
      setShown(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [gameId, target]);

  const ranked = game?.ranked ?? false;
  const b = game?.scoreBreakdown;
  const lines: { label: string; value: number }[] = b
    ? [
        { label: "Base points", value: b.basePoints },
        { label: "Speed bonus", value: b.speedBonus },
        { label: "Clean-sheet bonus", value: b.cleanBonus },
        { label: "First-solver bonus", value: b.firstSolverBonus },
        { label: "Mistake penalty", value: -Math.abs(b.mistakePenalty) },
      ].filter((l) => l.value !== 0)
    : [];

  return (
    <Dialog open={open} onOpenChange={(v) => (!v ? onClose() : undefined)}>
      {open && game ? (
        <>
          <Confetti />
          <DialogContent size="sm" className="items-stretch">
            <div className="relative overflow-hidden px-5 pt-4 pb-5 text-center sm:px-8 sm:pt-8">
              <div
                aria-hidden
                className="sd-burst pointer-events-none absolute top-0 left-1/2 size-96 -translate-x-1/2 -translate-y-1/3 opacity-60"
              />
              <div className="relative mx-auto grid size-28 place-items-center">
                <span className="sd-ring absolute inset-0 rounded-full border-2 border-brand/60" />
                <span
                  className="sd-ring absolute inset-0 rounded-full border-2 border-brand/40"
                  style={{ animationDelay: "0.8s" }}
                />
                <span className="sd-pop grid size-24 place-items-center rounded-full bg-linear-to-br from-brand-400 via-brand-500 to-brand-700 text-white shadow-[0_20px_50px_-12px_rgb(27_99_255/0.75)] ring-4 ring-white/10">
                  <IconTrophy className="size-12" strokeWidth={1.5} />
                </span>
              </div>

              <p className="relative mt-4 font-mono text-2xs font-semibold tracking-widest text-brand-ink uppercase">
                {game.difficulty} board · {ranked ? "ranked run" : "practice run"}
              </p>
              <DialogTitle className="relative mt-1 text-3xl font-extrabold sm:text-4xl">
                Puzzle solved!
              </DialogTitle>
              <DialogDescription className="relative mt-1.5 text-sm">
                {ranked
                  ? game.mistakes === 0
                    ? "A flawless run — not a single mistake."
                    : `Cleared with ${game.mistakes} mistake${game.mistakes === 1 ? "" : "s"}. Nicely recovered.`
                  : "Hints were used, so this board counted as practice (0 points)."}
              </DialogDescription>

              <div className="sd-rise relative mt-5 rounded-2xl border border-brand/30 bg-linear-to-b from-brand/15 to-transparent p-4">
                <p className="font-display text-5xl font-extrabold text-body tabular-nums">
                  +{shown.toLocaleString()}
                </p>
                <p className="font-mono text-2xs tracking-wider text-muted uppercase">
                  Championship points
                </p>
                {monthRank != null ? (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-brand/15 px-3 py-1 font-mono text-2xs font-semibold text-brand-ink">
                    <IconBolt className="size-3.5" />
                    Month rank #{monthRank}
                    {monthPoints != null ? ` · ${monthPoints.toLocaleString()} pts` : ""}
                  </p>
                ) : null}
              </div>

              <div className="relative mt-3 grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl border border-line bg-surface p-2.5">
                  <IconClock className="mx-auto size-4 text-muted" />
                  <p className="mt-1 font-mono font-bold text-body tabular-nums">
                    {formatClock(game.durationSec)}
                  </p>
                  <p className="text-2xs text-muted">Time</p>
                </div>
                <div className="rounded-xl border border-line bg-surface p-2.5">
                  <span className="flex justify-center gap-0.5">
                    {[0, 1, 2].map((m) => (
                      <IconHeart
                        key={m}
                        filled={m >= game.mistakes}
                        className={`size-4 ${m >= game.mistakes ? "text-danger" : "text-line"}`}
                      />
                    ))}
                  </span>
                  <p className="mt-1 font-mono font-bold text-body">
                    {game.mistakes}/3
                  </p>
                  <p className="text-2xs text-muted">Mistakes</p>
                </div>
                <div className="rounded-xl border border-line bg-surface p-2.5">
                  <IconFlag className="mx-auto size-4 text-muted" />
                  <p className="mt-1 font-mono font-bold text-body capitalize">
                    {game.difficulty}
                  </p>
                  <p className="text-2xs text-muted">Level</p>
                </div>
              </div>

              {lines.length > 0 && ranked ? (
                <ul className="relative mt-3 divide-y divide-line rounded-xl border border-line bg-surface text-left text-xs">
                  {lines.map((l) => (
                    <li key={l.label} className="flex justify-between px-3 py-1.5">
                      <span className="text-muted">{l.label}</span>
                      <span
                        className={`font-mono font-semibold ${l.value < 0 ? "text-danger" : "text-body"}`}
                      >
                        {l.value > 0 ? "+" : ""}
                        {l.value}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}

              {game.isFirstSolveClaim ? (
                <p className="sd-rise relative mt-3 rounded-xl border border-signal/40 bg-signal/10 px-3 py-2 text-xs font-semibold text-body">
                  🏅 First solver of this pattern — permanent credit
                  {game.firstSolver ? ` to ${displayName(game.firstSolver)}` : ""}!
                </p>
              ) : null}
            </div>

            <DialogFooter>
              <FlairButton
                type="button"
                variant="stroke"
                className="w-full sm:w-auto"
                onClick={onClose}
              >
                View board
              </FlairButton>
              <FlairButton
                type="button"
                variant="primary"
                className="w-full sm:w-auto"
                onClick={onNext}
              >
                {game.nextGame ? `Next: ${game.nextGame.difficulty} board` : "Play next board"}
              </FlairButton>
            </DialogFooter>
          </DialogContent>
        </>
      ) : null}
    </Dialog>
  );
}
