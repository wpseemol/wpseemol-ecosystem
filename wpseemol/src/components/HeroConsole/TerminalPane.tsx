"use client";

import {
  useEffect,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from "react";

type TerminalPaneProps = {
  value: string;
  visible: boolean;
  terminalRef: RefObject<HTMLTextAreaElement | null>;
  onChange: (value: string) => void;
  onSubmitCommand: (cmd: string, nextBuffer: string) => void;
  onFocus: () => void;
  onActivity: () => void;
};

/**
 * Full multi-line terminal buffer — write like a real text editor.
 * Enter on a `$ command` line runs it; no separate single-line input.
 */
export default function TerminalPane({
  value,
  visible,
  terminalRef,
  onChange,
  onSubmitCommand,
  onFocus,
  onActivity,
}: TerminalPaneProps) {
  useEffect(() => {
    const el = terminalRef.current;
    if (!el || !visible) return;
    el.scrollTop = el.scrollHeight;
  }, [value, visible, terminalRef]);

  if (!visible) return null;

  function onKeyDown(e: ReactKeyboardEvent<HTMLTextAreaElement>) {
    onActivity();
    if (e.key !== "Enter" || e.shiftKey) return;

    const el = e.currentTarget;
    const cursor = el.selectionStart;
    const before = value.slice(0, cursor);
    const after = value.slice(cursor);
    const lineStart = before.lastIndexOf("\n") + 1;
    const line = before.slice(lineStart).replace(/\r$/, "");
    const match = line.match(/^\$\s?(.*)$/);
    const cmd = (match ? match[1] : line).trim();

    // Allow blank Enter to just insert a new `$ ` prompt line
    e.preventDefault();

    if (!cmd) {
      const next = `${before}\n$ ${after}`;
      onChange(next);
      window.requestAnimationFrame(() => {
        const pos = before.length + 3;
        el.selectionStart = el.selectionEnd = pos;
      });
      return;
    }

    // Keep the typed `$ cmd` line, then parent appends output + new prompt
    const kept = `${before}\n`;
    onSubmitCommand(cmd, kept + after);
  }

  return (
    <div className="flex h-[9.5rem] shrink-0 flex-col border-t border-white/10 bg-[#0a101a] sm:h-44">
      <div className="flex shrink-0 items-center border-b border-white/5 px-3 py-1.5">
        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-600">
          terminal
        </span>
        <span className="ml-auto font-mono text-[10px] text-slate-700">
          Enter run · Shift+Enter newline
        </span>
      </div>
      <textarea
        ref={terminalRef}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          onActivity();
        }}
        onFocus={onFocus}
        onKeyDown={onKeyDown}
        spellCheck={false}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        aria-label="Terminal editor"
        placeholder={"$ ls\n$ pwd\n$ run"}
        className="min-h-0 min-w-0 flex-1 cursor-text resize-none overflow-y-auto bg-transparent px-4 py-2 font-mono text-[11px] leading-relaxed text-[#C4CEDF] caret-[#5B8CFF] outline-none selection:bg-[#5B8CFF]/35 selection:text-white placeholder:text-slate-700 sm:text-[12px]"
      />
    </div>
  );
}
