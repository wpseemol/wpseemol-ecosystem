"use client";

import { gsap } from "gsap";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
  type UIEvent,
} from "react";
import site from "@/data/site.json";
import { introDone } from "@/lib/intro";

type Token = { t: string; v: string };

type TermLine = { kind: "in" | "out" | "err" | "ok"; text: string };

const CONSOLE_RESULT = "Let's build something great.";
const LOOP_PAUSE_MS = 4500;
const IDLE_RESUME_MS = 28000;
const TYPE_MS_PER_CHAR = 26;
const TERM_H = "8.5rem";

const SITE_PATHS: Record<string, string> = {
  contact: "/contact",
  projects: "/projects",
  tools: "/tools",
  about: "/about",
  services: "/services",
  home: "/",
  ".": "/",
  "..": "/",
};

function resolveSitePath(raw: string): string | null {
  const key = raw
    .trim()
    .toLowerCase()
    .replace(/^\.\//, "")
    .replace(/\/+$/, "");
  if (!key) return null;
  if (key.startsWith("/")) return key;
  return SITE_PATHS[key] ?? null;
}

function buildDemoSource(lines: Token[][]): string {
  const body = lines.map((line) => line.map((t) => t.v).join("")).join("\n");
  return `${site.codeSnippet.comment}\n${body}`;
}

function stringify(v: unknown): string {
  if (typeof v === "string") return v;
  if (typeof v === "undefined") return "undefined";
  if (typeof v === "function") return "[Function]";
  try {
    return JSON.stringify(v, null, 0) ?? String(v);
  } catch {
    return String(v);
  }
}

/** Tiny browser sandbox — runs editor code + optional extra statement. */
function runSandbox(
  source: string,
  extra = "",
): { out: string[]; err?: string } {
  const logs: string[] = [];
  const fakeConsole = {
    log: (...args: unknown[]) => {
      logs.push(args.map(stringify).join(" "));
    },
    error: (...args: unknown[]) => {
      logs.push(args.map(stringify).join(" "));
    },
    clear: () => {
      logs.length = 0;
    },
  };

  try {
    // Isolated Function scope — no access to React/component locals.
    // eslint-disable-next-line no-new-func
    const fn = new Function(
      "console",
      `"use strict";\n${source}\n${extra}\n`,
    );
    fn(fakeConsole);
    return { out: logs };
  } catch (e) {
    return {
      out: logs,
      err: e instanceof Error ? e.message : String(e),
    };
  }
}

function runShell(
  raw: string,
  editorText: string,
): { lines: TermLine[]; clearTerm?: boolean; clearCode?: boolean; resetDemo?: boolean; nav?: string } {
  const cmd = raw.trim();
  if (!cmd) return { lines: [] };

  const lower = cmd.toLowerCase().replace(/\s+/g, "");
  const [bin, ...args] = cmd.split(/\s+/);
  const binL = (bin || "").toLowerCase();

  if (
    binL === "clear"
    || binL === "cls"
    || lower === "clear()"
    || lower === "console.clear()"
    || lower === "console.clear"
  ) {
    return { lines: [], clearTerm: true };
  }

  if (binL === "rm" || binL === "new") {
    return {
      lines: [{ kind: "ok", text: "editor cleared" }],
      clearCode: true,
      clearTerm: true,
    };
  }

  if (binL === "reset" || binL === "demo") {
    return {
      lines: [{ kind: "ok", text: "demo restored" }],
      resetDemo: true,
      clearTerm: true,
    };
  }

  if (binL === "help" || binL === "?") {
    return {
      lines: [
        {
          kind: "out",
          text: "write code above · run / node · console.log(…) · clear · rm · reset · cd · hire",
        },
      ],
    };
  }

  if (binL === "whoami") return { lines: [{ kind: "out", text: "seemol" }] };
  if (binL === "pwd") {
    return { lines: [{ kind: "out", text: "/home/seemol/portfolio" }] };
  }
  if (binL === "ls") {
    return {
      lines: [
        {
          kind: "out",
          text: "seemol.config.ts  projects/  tools/  contact/  about/  services/",
        },
      ],
    };
  }

  if (
    binL === "status"
    || lower === "seemol.status"
    || lower === "seemol.status()"
  ) {
    return { lines: [{ kind: "out", text: "'available'" }] };
  }

  if (binL === "hire" || lower === "seemol.hire") {
    return { lines: [], nav: "/contact" };
  }

  if (binL === "cd" || binL === "open" || binL === "goto") {
    const dest = resolveSitePath(args[0] || "");
    if (!dest) {
      return {
        lines: [
          {
            kind: "err",
            text: "cd: no such path — try: contact projects tools about services",
          },
        ],
      };
    }
    return { lines: [], nav: dest };
  }

  if (binL === "echo") {
    return { lines: [{ kind: "out", text: args.join(" ") || "" }] };
  }

  // Run the editor buffer (real console)
  if (binL === "node" || binL === "run" || lower === "node." || binL === "./seemol.config.ts") {
    const result = runSandbox(editorText);
    if (result.err) return { lines: [{ kind: "err", text: result.err }] };
    if (!result.out.length) {
      return { lines: [{ kind: "out", text: "undefined" }] };
    }
    return { lines: result.out.map((t) => ({ kind: "out" as const, text: t })) };
  }

  // Expression / console.log against editor scope
  const isExpr =
    /^(console\.|typeof\s|new\s|[a-zA-Z_$]|[[{'"`0-9]|!|\(|\+)/.test(cmd)
    && !/^(cd|ls|pwd|help|hire|open|goto|rm|new|reset|demo|clear|cls|echo|node|run)\b/i.test(
      cmd,
    );

  if (isExpr) {
    const extra = /^(const|let|var|function|class|if|for|while|switch|try|throw|import|export)\b/.test(
      cmd,
    )
      ? `${cmd}`
      : `console.log((${cmd.replace(/;+\s*$/, "")}))`;
    const result = runSandbox(editorText, extra);
    if (result.err) return { lines: [{ kind: "err", text: result.err }] };
    if (!result.out.length) {
      return { lines: [{ kind: "out", text: "undefined" }] };
    }
    return { lines: result.out.map((t) => ({ kind: "out" as const, text: t })) };
  }

  return { lines: [{ kind: "err", text: `command not found: ${bin}` }] };
}

/**
 * Real mini code editor + linked JS console.
 * Starts defocused; write freely forever; terminal evals against the buffer.
 */
export default function HeroConsole() {
  const router = useRouter();
  const lines = site.codeSnippet.lines as Token[][];
  const demoSource = useMemo(() => buildDemoSource(lines), [lines]);

  const [editorText, setEditorText] = useState("");
  const [showTerm, setShowTerm] = useState(false);
  const [userMode, setUserMode] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [userLine, setUserLine] = useState("");
  const [termLines, setTermLines] = useState<TermLine[]>([]);
  const [editorFocused, setEditorFocused] = useState(false);

  const cardRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const termScrollRef = useRef<HTMLDivElement>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);
  const loopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userModeRef = useRef(false);
  const dirtyRef = useRef(false);
  const cancelledRef = useRef(false);

  const lineCount = Math.max(1, editorText.split("\n").length);

  const clearTimers = useCallback(() => {
    tweenRef.current?.kill();
    tweenRef.current = null;
    if (loopTimer.current) {
      clearTimeout(loopTimer.current);
      loopTimer.current = null;
    }
  }, []);

  const clearConsole = useCallback(() => {
    setTermLines([]);
    setUserLine("");
  }, []);

  const runDemo = useCallback(() => {
    if (cancelledRef.current || userModeRef.current || dirtyRef.current) return;
    clearTimers();
    setEditorText("");
    setShowTerm(false);
    setTermLines([]);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setEditorText(demoSource);
      setShowTerm(true);
      return;
    }

    const obj = { n: 0 };
    tweenRef.current = gsap.to(obj, {
      n: demoSource.length,
      duration: Math.max(2.2, demoSource.length * (TYPE_MS_PER_CHAR / 1000)),
      ease: "none",
      onUpdate: () => {
        if (!userModeRef.current && !dirtyRef.current) {
          setEditorText(demoSource.slice(0, Math.floor(obj.n)));
        }
      },
      onComplete: () => {
        if (userModeRef.current || dirtyRef.current || cancelledRef.current) {
          return;
        }
        setEditorText(demoSource);
        setShowTerm(true);
        // Seed terminal with a real run of the demo buffer
        const seeded = runSandbox(demoSource);
        setTermLines(
          seeded.out.length
            ? seeded.out.map((t) => ({ kind: "out" as const, text: t }))
            : [{ kind: "out", text: CONSOLE_RESULT }],
        );
        loopTimer.current = setTimeout(() => {
          if (!userModeRef.current && !dirtyRef.current && !cancelledRef.current) {
            runDemo();
          }
        }, LOOP_PAUSE_MS);
      },
    });
  }, [clearTimers, demoSource]);

  const scheduleIdleResume = useCallback(() => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => {
      const active = document.activeElement;
      if (active === editorRef.current || active === inputRef.current) {
        scheduleIdleResume();
        return;
      }
      // Never wipe user's freeform code
      if (dirtyRef.current) return;
      userModeRef.current = false;
      setUserMode(false);
      setEditorFocused(false);
      setUserLine("");
      setTermLines([]);
      runDemo();
    }, IDLE_RESUME_MS);
  }, [runDemo]);

  const enterUserMode = useCallback(() => {
    userModeRef.current = true;
    setUserMode(true);
    clearTimers();
    setShowTerm(true);
    setEditorText((prev) => (prev.length ? prev : demoSource));
    scheduleIdleResume();
  }, [clearTimers, demoSource, scheduleIdleResume]);

  const markDirty = useCallback(() => {
    dirtyRef.current = true;
    setDirty(true);
  }, []);

  useEffect(() => {
    cancelledRef.current = false;
    let cancelled = false;
    introDone.then(() => {
      if (cancelled) return;
      runDemo();
    });
    return () => {
      cancelled = true;
      cancelledRef.current = true;
      clearTimers();
      if (idleTimer.current) clearTimeout(idleTimer.current);
    };
  }, [clearTimers, runDemo]);

  useEffect(() => {
    const el = termScrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [termLines, showTerm, userMode]);

  useEffect(() => {
    const el = editorRef.current;
    if (!el || userModeRef.current || editorFocused) return;
    el.scrollTop = el.scrollHeight;
    if (gutterRef.current) gutterRef.current.scrollTop = el.scrollTop;
  }, [editorText, editorFocused]);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.matchMedia("(hover: none)").matches) return;

    const rotX = gsap.quickTo(el, "rotateX", {
      duration: 0.7,
      ease: "power3.out",
    });
    const rotY = gsap.quickTo(el, "rotateY", {
      duration: 0.7,
      ease: "power3.out",
    });

    const onMove = (e: PointerEvent) => {
      if (userModeRef.current || dirtyRef.current) return;
      const r = el.getBoundingClientRect();
      rotY(((e.clientX - r.left) / r.width - 0.5) * 6);
      rotX(-((e.clientY - r.top) / r.height - 0.5) * 6);
    };
    const onLeave = () => {
      rotX(0);
      rotY(0);
    };

    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  function syncGutterScroll(e: UIEvent<HTMLTextAreaElement>) {
    if (gutterRef.current) {
      gutterRef.current.scrollTop = e.currentTarget.scrollTop;
    }
  }

  function onClearClick(e: MouseEvent) {
    e.stopPropagation();
    enterUserMode();
    clearConsole();
    scheduleIdleResume();
    // Keep editor focused freedom — don't steal to terminal
  }

  function onEditorKeyDown(e: ReactKeyboardEvent<HTMLTextAreaElement>) {
    scheduleIdleResume();
    if (e.key === "Tab") {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = `${el.value.slice(0, start)}  ${el.value.slice(end)}`;
      markDirty();
      setEditorText(next);
      window.requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 2;
      });
    }
  }

  function onUserKey(e: ReactKeyboardEvent<HTMLInputElement>) {
    scheduleIdleResume();
    if (e.key !== "Enter") return;
    e.preventDefault();
    const cmd = userLine.trim();
    if (!cmd) return;

    const result = runShell(cmd, editorText);

    if (result.clearTerm) clearConsole();
    if (result.clearCode) {
      markDirty();
      setEditorText("");
      // stay defocused until user clicks editor — or focus editor for writing
      window.requestAnimationFrame(() => editorRef.current?.focus());
    }
    if (result.resetDemo) {
      dirtyRef.current = false;
      setDirty(false);
      setEditorText(demoSource);
    }

    if (result.nav) {
      setTermLines((prev) =>
        [
          ...prev,
          { kind: "in" as const, text: cmd },
          { kind: "ok" as const, text: `→ opening ${result.nav}` },
        ].slice(-40),
      );
      setUserLine("");
      window.setTimeout(() => router.push(result.nav!), 180);
      return;
    }

    if (!result.clearTerm || result.lines.length) {
      setTermLines((prev) =>
        [...prev, { kind: "in" as const, text: cmd }, ...result.lines].slice(
          -40,
        ),
      );
    }

    setUserLine("");
  }

  return (
    <div
      ref={cardRef}
      role="region"
      aria-label="Interactive code editor console"
      className="relative h-[min(30rem,62vh)] w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-[#1e2a44] bg-[#070b12] shadow-[0_0_0_1px_rgba(125,162,255,0.12),0_24px_60px_rgba(0,0,0,0.45)] sm:h-[32rem]"
      style={{ transformStyle: "preserve-3d", perspective: 900 }}
    >
      {/* Title bar */}
      <div className="relative z-20 flex min-w-0 cursor-default items-center gap-2 border-b border-white/10 bg-[#0c121c] px-3 py-2.5 sm:px-4">
        <span className="h-2.5 w-2.5 shrink-0 cursor-pointer rounded-full bg-[#ff5f57]" />
        <span className="h-2.5 w-2.5 shrink-0 cursor-pointer rounded-full bg-[#febc2e]" />
        <span className="h-2.5 w-2.5 shrink-0 cursor-pointer rounded-full bg-[#28c840]" />
        <span className="ml-1 min-w-0 flex-1 truncate text-center font-mono text-2xs text-slate-500">
          {dirty ? "sandbox.ts" : "seemol.config.ts"}
        </span>
        <button
          type="button"
          onClick={onClearClick}
          className="shrink-0 cursor-pointer rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-400 transition hover:border-[#5B8CFF]/50 hover:text-[#9BB6FF]"
          title="clear terminal"
        >
          Clear
        </button>
        <span className="hidden shrink-0 font-mono text-[10px] uppercase tracking-wider text-slate-600 sm:inline">
          {userMode ? "interactive" : "demo"}
        </span>
      </div>

      {/* Real editor surface — starts defocused; I-beam; infinite write */}
      <div
        className="absolute inset-x-0 top-[2.6rem] bottom-0 z-0 flex cursor-text"
        style={{ paddingBottom: `calc(${TERM_H} + 0.35rem)` }}
      >
        {/* Line numbers */}
        <div
          ref={gutterRef}
          aria-hidden
          className="shrink-0 select-none overflow-hidden border-r border-white/5 bg-[#080d16] px-2 pt-3 text-right font-mono text-[10px] leading-[1.55] text-slate-600 sm:px-2.5 sm:text-[11px] sm:leading-[1.6]"
        >
          {Array.from({ length: lineCount }, (_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>

        <textarea
          ref={editorRef}
          value={editorText}
          onScroll={syncGutterScroll}
          onChange={(e) => {
            enterUserMode();
            markDirty();
            setEditorText(e.target.value);
            scheduleIdleResume();
          }}
          onFocus={() => {
            enterUserMode();
            setEditorFocused(true);
          }}
          onBlur={() => setEditorFocused(false)}
          onKeyDown={onEditorKeyDown}
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          aria-label="Code editor"
          placeholder="// click here and write anything…"
          className="min-w-0 flex-1 cursor-text resize-none overflow-x-auto overflow-y-auto bg-transparent px-3 pt-3 pb-2 font-mono text-[11px] leading-[1.55] text-[#C4CEDF] caret-[#5B8CFF] outline-none selection:bg-[#5B8CFF]/35 selection:text-white placeholder:text-slate-600 [-ms-overflow-style:none] [scrollbar-width:none] sm:px-4 sm:text-[12px] sm:leading-[1.6] [&::-webkit-scrollbar]:hidden"
        />
      </div>

      {/* Absolute terminal — evals against editor buffer */}
      {(showTerm || userMode) && (
        <div
          className="absolute inset-x-0 bottom-0 z-10 flex cursor-text flex-col overflow-hidden border-t border-white/10 bg-[#0a101a]/96 backdrop-blur-sm"
          style={{ height: TERM_H }}
          onMouseDown={(e) => {
            e.stopPropagation();
            enterUserMode();
            window.requestAnimationFrame(() => inputRef.current?.focus());
          }}
        >
          <div
            ref={termScrollRef}
            className="min-h-0 min-w-0 flex-1 cursor-text overflow-x-hidden overflow-y-auto overscroll-contain px-4 py-2 font-mono text-[11px] leading-relaxed break-all [overflow-wrap:anywhere] [-ms-overflow-style:none] [scrollbar-width:none] sm:text-[12px] [&::-webkit-scrollbar]:hidden"
          >
            <p className="max-w-full text-slate-500">
              <span className="text-[#5B8CFF]">$</span>{" "}
              {dirty ? "node sandbox.ts" : "node seemol.config.ts"}
            </p>

            {termLines.map((line, i) => {
              if (line.kind === "in") {
                return (
                  <p key={`in-${i}`} className="mt-1.5 max-w-full text-slate-300">
                    <span className="text-[#5B8CFF]">$</span> {line.text}
                  </p>
                );
              }
              const color =
                line.kind === "err"
                  ? "text-[#ff7b72]"
                  : line.kind === "ok"
                    ? "text-[#7ee787]"
                    : "text-[#C4CEDF]";
              return (
                <p key={`out-${i}`} className={`mt-0.5 max-w-full ${color}`}>
                  {line.text}
                </p>
              );
            })}
          </div>

          <div className="flex shrink-0 min-w-0 cursor-text items-center gap-2 border-t border-white/5 px-4 py-2">
            <span className="shrink-0 text-[#5B8CFF]">$</span>
            <input
              ref={inputRef}
              value={userLine}
              onChange={(e) => {
                setUserLine(e.target.value);
                scheduleIdleResume();
              }}
              onKeyDown={onUserKey}
              onFocus={enterUserMode}
              spellCheck={false}
              autoComplete="off"
              aria-label="Console input"
              placeholder={
                userMode
                  ? "console.log(a) · run · clear…"
                  : "click to run commands…"
              }
              className="min-w-0 flex-1 cursor-text overflow-hidden bg-transparent text-[11px] text-[#C4CEDF] caret-[#5B8CFF] outline-none selection:bg-[#5B8CFF]/35 selection:text-white placeholder:text-slate-600 sm:text-[12.5px]"
            />
            <span
              className={`inline-block h-[1.05em] w-[0.55em] shrink-0 bg-[#5B8CFF] ${
                userMode && !editorFocused ? "animate-caret" : "opacity-30"
              }`}
            />
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-px bg-gradient-to-r from-transparent via-[#5B8CFF]/60 to-transparent" />
    </div>
  );
}
