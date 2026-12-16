"use client";

type Props = {
  disabled?: boolean;
  notesMode: boolean;
  onDigit: (n: number) => void;
};

export function NumberPad({ disabled, notesMode, onDigit }: Props) {
  return (
    <div className="grid grid-cols-9 gap-1.5 sm:gap-2">
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
        <button
          key={n}
          type="button"
          disabled={disabled}
          onClick={() => onDigit(n)}
          className={`flex aspect-square items-center justify-center rounded-lg border border-line bg-elev font-display text-lg font-bold text-body transition hover:border-brand hover:bg-brand/10 hover:text-brand-ink disabled:opacity-40 sm:text-xl ${
            notesMode ? "ring-1 ring-brand/30" : ""
          }`}
        >
          {n}
        </button>
      ))}
    </div>
  );
}
