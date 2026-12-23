"use client";

import type { NotesGrid } from "@/lib/sudoku/types";

type Props = {
  initialGrid: string;
  currentGrid: string;
  notesGrid: NotesGrid;
  selected: number | null;
  locked: boolean;
  flashWrong: number | null;
  onSelect: (index: number) => void;
};

function peers(index: number): Set<number> {
  const r = Math.floor(index / 9);
  const c = index % 9;
  const set = new Set<number>();
  for (let i = 0; i < 9; i++) {
    set.add(r * 9 + i);
    set.add(i * 9 + c);
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let rr = br; rr < br + 3; rr++) {
    for (let cc = bc; cc < bc + 3; cc++) {
      set.add(rr * 9 + cc);
    }
  }
  return set;
}

export function SudokuBoard({
  initialGrid,
  currentGrid,
  notesGrid,
  selected,
  locked,
  flashWrong,
  onSelect,
}: Props) {
  const selectedValue =
    selected != null && currentGrid[selected] !== "0"
      ? currentGrid[selected]
      : null;
  const highlight = selected != null ? peers(selected) : new Set<number>();

  return (
    <div
      className={`sudoku-board mx-auto grid aspect-square w-full max-w-[min(100%,520px)] grid-cols-9 overflow-hidden rounded-xl border-2 border-line bg-elev shadow-[0_24px_60px_-28px_rgb(0_0_0_/0.55)] ${
        locked ? "opacity-80" : ""
      }`}
      role="grid"
      aria-label="Sudoku board"
    >
      {Array.from({ length: 81 }, (_, i) => {
        const r = Math.floor(i / 9);
        const c = i % 9;
        const clue = initialGrid[i] !== "0";
        const val = currentGrid[i];
        const notes = notesGrid[i] ?? [];
        const isSelected = selected === i;
        const inUnit = highlight.has(i);
        const sameDigit =
          selectedValue && val === selectedValue && val !== "0";
        const thickR = c === 2 || c === 5;
        const thickB = r === 2 || r === 5;
        const wrong = flashWrong === i;

        return (
          <button
            key={i}
            type="button"
            role="gridcell"
            disabled={locked}
            aria-selected={isSelected}
            onClick={() => onSelect(i)}
            className={`relative flex touch-manipulation items-center justify-center border-line text-lg select-none font-semibold transition-colors sm:text-xl md:text-2xl ${
              thickR ? "border-r-2 border-r-brand-500/50" : "border-r"
            } ${thickB ? "border-b-2 border-b-brand-500/50" : "border-b"} ${
              isSelected
                ? "bg-brand-500/25 text-brand-ink"
                : sameDigit
                  ? "bg-brand-500/15 text-brand-ink"
                  : inUnit
                    ? "bg-surface"
                    : "bg-elev"
            } ${clue ? "font-bold text-body" : "font-semibold text-brand-ink"} ${
              wrong ? "bg-danger/25 text-danger animate-pulse" : ""
            }`}
          >
            {val !== "0" ? (
              <span>{val}</span>
            ) : notes.length ? (
              <span className="grid grid-cols-3 gap-0 p-0.5 font-mono text-[8px] leading-none text-muted sm:text-[9px]">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                  <span
                    key={n}
                    className={`flex h-2.5 w-2.5 items-center justify-center sm:h-3 sm:w-3 ${
                      notes.includes(n) ? "text-brand-ink" : "opacity-0"
                    }`}
                  >
                    {n}
                  </span>
                ))}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
