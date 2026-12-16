"use client";

import {
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
  type UIEvent,
} from "react";

type EditorPaneProps = {
  value: string;
  editorRef: RefObject<HTMLTextAreaElement | null>;
  autoScroll: boolean;
  onChange: (value: string) => void;
  onFocus: () => void;
  onBlur: () => void;
  onActivity: () => void;
};

export default function EditorPane({
  value,
  editorRef,
  autoScroll,
  onChange,
  onFocus,
  onBlur,
  onActivity,
}: EditorPaneProps) {
  const gutterRef = useRef<HTMLDivElement>(null);
  const lineCount = Math.max(1, value.split("\n").length);

  useEffect(() => {
    const el = editorRef.current;
    if (!el || !autoScroll) return;
    el.scrollTop = el.scrollHeight;
    if (gutterRef.current) gutterRef.current.scrollTop = el.scrollTop;
  }, [value, autoScroll, editorRef]);

  function syncGutterScroll(e: UIEvent<HTMLTextAreaElement>) {
    if (gutterRef.current) {
      gutterRef.current.scrollTop = e.currentTarget.scrollTop;
    }
  }

  function onKeyDown(e: ReactKeyboardEvent<HTMLTextAreaElement>) {
    onActivity();
    if (e.key !== "Tab") return;
    e.preventDefault();
    const el = e.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = `${el.value.slice(0, start)}  ${el.value.slice(end)}`;
    onChange(next);
    window.requestAnimationFrame(() => {
      el.selectionStart = el.selectionEnd = start + 2;
    });
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 cursor-text">
      <div
        ref={gutterRef}
        aria-hidden
        className="shrink-0 select-none overflow-hidden border-r border-white/5 bg-[#080d16] px-2 pt-3 text-right font-mono text-[10px] leading-[1.55] text-slate-600 sm:text-[11px] sm:leading-[1.6]"
      >
        {Array.from({ length: lineCount }, (_, i) => (
          <div key={i}>{i + 1}</div>
        ))}
      </div>
      <textarea
        ref={editorRef}
        value={value}
        onScroll={syncGutterScroll}
        onChange={(e) => onChange(e.target.value)}
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        spellCheck={false}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        aria-label="Code editor"
        placeholder="// write code here…"
        className="min-h-0 min-w-0 flex-1 cursor-text resize-none overflow-y-auto bg-transparent px-3 pt-3 pb-3 font-mono text-[11px] leading-[1.55] text-[#C4CEDF] caret-[#5B8CFF] outline-none selection:bg-[#5B8CFF]/35 selection:text-white placeholder:text-slate-600 sm:px-4 sm:text-[12px] sm:leading-[1.6]"
      />
    </div>
  );
}
