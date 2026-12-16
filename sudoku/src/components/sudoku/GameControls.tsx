"use client";

type Props = {
  notesMode: boolean;
  disabled?: boolean;
  onUndo: () => void;
  onErase: () => void;
  onToggleNotes: () => void;
  onHint: () => void;
};

export function GameControls({
  notesMode,
  disabled,
  onUndo,
  onErase,
  onToggleNotes,
  onHint,
}: Props) {
  const btn =
    "flex flex-col items-center gap-1 rounded-xl border border-line bg-elev px-3 py-2.5 text-xs font-semibold text-muted transition hover:border-brand hover:text-brand-ink disabled:opacity-40";

  return (
    <div className="grid grid-cols-4 gap-2">
      <button type="button" className={btn} disabled={disabled} onClick={onUndo}>
        <IconUndo />
        Undo
      </button>
      <button type="button" className={btn} disabled={disabled} onClick={onErase}>
        <IconErase />
        Erase
      </button>
      <button
        type="button"
        className={`${btn} ${notesMode ? "border-brand bg-brand/10 text-brand-ink" : ""}`}
        disabled={disabled}
        onClick={onToggleNotes}
      >
        <IconNotes />
        Notes
      </button>
      <button type="button" className={btn} disabled={disabled} onClick={onHint}>
        <IconHint />
        Hint
      </button>
    </div>
  );
}

function IconUndo() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M9 14L4 9l5-5" />
      <path d="M4 9h10a5 5 0 010 10h-1" />
    </svg>
  );
}
function IconErase() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M7 21h10M5 13l7-7 6 6-7 7H5v-6z" />
    </svg>
  );
}
function IconNotes() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
  );
}
function IconHint() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M9 18h6M10 22h4M12 2a7 7 0 00-4 12c.6.6 1 1.5 1 2.4V17h6v-.6c0-.9.4-1.8 1-2.4A7 7 0 0012 2z" />
    </svg>
  );
}
