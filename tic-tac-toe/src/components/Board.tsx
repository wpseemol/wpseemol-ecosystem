"use client";

import type { Cell } from "@/lib/ttt";

type Props = {
  board: Cell[];
  disabled?: boolean;
  onMove?: (index: number) => void;
  highlightTurn?: boolean;
};

export function Board({ board, disabled, onMove, highlightTurn }: Props) {
  return (
    <div
      className={`mx-auto grid aspect-square w-full grid-cols-3 gap-2 rounded-card border border-line bg-elev p-2.5 touch-manipulation sm:gap-2.5 sm:p-3 ${
        highlightTurn ? "turn-pulse" : ""
      }`}
    >
      {board.map((cell, i) => (
        <button
          key={i}
          type="button"
          disabled={disabled || Boolean(cell)}
          onClick={() => onMove?.(i)}
          className="flex aspect-square min-h-[2.75rem] items-center justify-center rounded-xl border border-line bg-surface text-3xl font-bold text-brand-ink transition enabled:active:scale-[0.98] enabled:hover:border-brand-400 enabled:hover:bg-ink disabled:cursor-default sm:text-5xl"
        >
          {cell ? (
            <span
              className={`cell-mark font-display ${
                cell === "O" ? "text-brand-400" : "text-brand-ink"
              }`}
            >
              {cell}
            </span>
          ) : (
            <span className="sr-only">Empty</span>
          )}
        </button>
      ))}
    </div>
  );
}
