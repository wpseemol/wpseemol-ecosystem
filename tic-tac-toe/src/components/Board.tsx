"use client";

import type { Cell } from "@/lib/ttt";

type Props = {
  board: Cell[];
  disabled?: boolean;
  onMove?: (index: number) => void;
  highlightTurn?: boolean;
  thinking?: boolean;
  thinkingLabel?: string;
  winLine?: number[] | null;
  celebrate?: boolean;
};

export function Board({
  board,
  disabled,
  onMove,
  highlightTurn,
  thinking,
  thinkingLabel = "AI is thinking…",
  winLine,
  celebrate,
}: Props) {
  const winSet = winLine ? new Set(winLine) : null;

  return (
    <div className={`relative ${celebrate ? "board-celebrate" : ""}`}>
      <div
        className={`mx-auto grid aspect-square w-full grid-cols-3 gap-2 rounded-card border border-line bg-elev p-2.5 touch-manipulation sm:gap-2.5 sm:p-3 ${
          highlightTurn && !thinking ? "turn-pulse" : ""
        } ${thinking ? "opacity-80" : ""} ${celebrate ? "board-blast" : ""}`}
        aria-busy={thinking || undefined}
      >
        {board.map((cell, i) => {
          const isWin = winSet?.has(i);
          return (
            <button
              key={i}
              type="button"
              disabled={disabled || thinking || Boolean(cell)}
              onClick={() => onMove?.(i)}
              className={`flex aspect-square min-h-[2.75rem] items-center justify-center rounded-xl border text-3xl font-bold text-brand-ink transition enabled:active:scale-[0.98] enabled:hover:border-brand-400 enabled:hover:bg-ink disabled:cursor-default sm:text-5xl ${
                isWin
                  ? "win-cell border-brand-400 bg-brand-500/15"
                  : "border-line bg-surface"
              }`}
            >
              {cell ? (
                <span
                  className={`cell-mark font-display ${
                    cell === "O" ? "text-brand-400" : "text-brand-ink"
                  } ${isWin ? "win-cell-mark" : ""}`}
                >
                  {cell}
                </span>
              ) : (
                <span className="sr-only">Empty</span>
              )}
            </button>
          );
        })}
      </div>

      {thinking ? (
        <div
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-card bg-[color-mix(in_srgb,var(--surface)_55%,transparent)] backdrop-blur-[1px]"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center gap-2.5 rounded-full border border-line bg-elev px-3.5 py-2 shadow-sm">
            <span className="ai-think-dots" aria-hidden>
              <span />
              <span />
              <span />
            </span>
            <span className="font-mono text-2xs uppercase tracking-[0.14em] text-body">
              {thinkingLabel}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
