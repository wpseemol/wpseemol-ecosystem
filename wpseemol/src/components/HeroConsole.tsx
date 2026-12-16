"use client";

import { gsap } from "gsap";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import site from "@/data/site.json";
import { introDone } from "@/lib/intro";

type Token = { t: string; v: string };

type TermLine = { kind: "in" | "out" | "err" | "ok"; text: string };

const TOKEN_CLASS: Record<string, string> = {
  kw: "text-[#7DA2FF]",
  var: "text-[#9BB6FF]",
  prop: "text-[#A8B8D8]",
  str: "text-[#E8B88A]",
  fn: "text-[#85A6FF]",
  plain: "text-slate-400",
};

const CONSOLE_RESULT = "Let's build something great.";
const LOOP_PAUSE_MS = 4200;
const IDLE_RESUME_MS = 12000;
const TYPE_MS_PER_CHAR = 28;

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

function runCommand(raw: string): TermLine[] {
  const cmd = raw.trim();
  const lower = cmd.toLowerCase().replace(/\s+/g, "");
  const [bin, ...args] = cmd.split(/\s+/);
  const binL = (bin || "").toLowerCase();

  if (!bin) return [];

  if (
    binL === "clear" ||
    binL === "cls" ||
    lower === "clear()" ||
    lower === "console.clear()" ||
    lower === "console.clear"
  ) {
    return [{ kind: "ok", text: "__CLEAR__" }];
  }

  if (binL === "help" || binL === "?") {
    return [
      {
        kind: "out",
        text: "help · clear() · cd · open · hire · ls · whoami · status · node · echo · console.log()",
      },
    ];
  }

  if (binL === "whoami") return [{ kind: "out", text: "seemol" }];
  if (binL === "pwd") return [{ kind: "out", text: "/home/seemol/portfolio" }];
  if (binL === "ls") {
    return [
      {
        kind: "out",
        text: "seemol.config.ts  projects/  tools/  contact/  about/  services/",
      },
    ];
  }

  if (
    binL === "status" ||
    lower === "seemol.status" ||
    lower === "seemol.status()"
  ) {
    return [{ kind: "out", text: "'available'" }];
  }

  if (binL === "hire" || lower === "seemol.hire") {
    return [{ kind: "ok", text: "__NAV__/contact" }];
  }

  if (binL === "cd" || binL === "open" || binL === "goto") {
    const dest = resolveSitePath(args[0] || "");
    if (!dest) {
      return [
        {
          kind: "err",
          text: `cd: no such path — try: contact projects tools about services`,
        },
      ];
    }
    return [{ kind: "ok", text: `__NAV__${dest}` }];
  }

  if (binL === "echo") {
    return [{ kind: "out", text: args.join(" ") || "" }];
  }

  if (binL === "node") {
    const file = args[0] || "";
    if (!file || file === "seemol.config.ts" || file === "./seemol.config.ts") {
      return [{ kind: "out", text: CONSOLE_RESULT }];
    }
    return [{ kind: "err", text: `Error: Cannot find module '${file}'` }];
  }

  const logMatch = cmd.match(
    /^console\.log\s*\(\s*(['"`])([\s\S]*?)\1\s*\)\s*;?\s*$/i,
  );
  if (logMatch) return [{ kind: "out", text: logMatch[2] }];
  if (/^console\.log\b/i.test(cmd)) {
    return [{ kind: "out", text: CONSOLE_RESULT }];
  }

  return [{ kind: "err", text: `command not found: ${bin}` }];
}

/**
 * Fixed-height hero console. Demo types + loops; click/type for shell.
 * Clear tab / clear() wipes the terminal without growing the hero layout.
 */
export default function HeroConsole() {
  const router = useRouter();
  const lines = site.codeSnippet.lines as Token[][];
  const total = lines.reduce(
    (sum, l) => sum + l.reduce((s, t) => s + t.v.length, 0) + 1,
    0,
  );

  const [typed, setTyped] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const [userMode, setUserMode] = useState(false);
  const [userLine, setUserLine] = useState("");
  const [termLines, setTermLines] = useState<TermLine[]>([]);

  const cardRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const codeScrollRef = useRef<HTMLPreElement>(null);
  const termScrollRef = useRef<HTMLDivElement>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);
  const loopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userModeRef = useRef(false);
  const cancelledRef = useRef(false);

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
    if (cancelledRef.current || userModeRef.current) return;
    clearTimers();
    setTyped(0);
    setShowResult(false);
    setTermLines([]);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTyped(total);
      setShowResult(true);
      return;
    }

    const obj = { n: 0 };
    tweenRef.current = gsap.to(obj, {
      n: total,
      duration: Math.max(2.4, total * (TYPE_MS_PER_CHAR / 1000)),
      ease: "none",
      onUpdate: () => {
        if (!userModeRef.current) setTyped(Math.floor(obj.n));
      },
      onComplete: () => {
        if (userModeRef.current || cancelledRef.current) return;
        setTyped(total);
        setShowResult(true);
        loopTimer.current = setTimeout(() => {
          if (!userModeRef.current && !cancelledRef.current) runDemo();
        }, LOOP_PAUSE_MS);
      },
    });
  }, [clearTimers, total]);

  const scheduleIdleResume = useCallback(() => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => {
      userModeRef.current = false;
      setUserMode(false);
      setUserLine("");
      setTermLines([]);
      runDemo();
    }, IDLE_RESUME_MS);
  }, [runDemo]);

  const enterUserMode = useCallback(() => {
    userModeRef.current = true;
    setUserMode(true);
    clearTimers();
    setTyped(total);
    setShowResult(true);
    inputRef.current?.focus();
    scheduleIdleResume();
  }, [clearTimers, scheduleIdleResume, total]);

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
  }, [termLines, showResult, userMode]);

  // Keep the typing caret / console.log line in view without a visible scrollbar
  useEffect(() => {
    const el = codeScrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [typed, showResult]);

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
      const r = el.getBoundingClientRect();
      rotY(((e.clientX - r.left) / r.width - 0.5) * 8);
      rotX(-((e.clientY - r.top) / r.height - 0.5) * 8);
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

  function onClearClick(e: MouseEvent) {
    e.stopPropagation();
    enterUserMode();
    clearConsole();
    scheduleIdleResume();
    inputRef.current?.focus();
  }

  function onUserKey(e: KeyboardEvent<HTMLInputElement>) {
    scheduleIdleResume();
    if (e.key !== "Enter") return;
    e.preventDefault();
    const cmd = userLine.trim();
    if (!cmd) return;

    const replies = runCommand(cmd);
    const nav = replies.find((r) => r.text.startsWith("__NAV__"));
    if (replies.some((r) => r.text === "__CLEAR__")) {
      clearConsole();
    } else if (nav) {
      const path = nav.text.slice("__NAV__".length);
      setTermLines((prev) =>
        [
          ...prev,
          { kind: "in" as const, text: cmd },
          { kind: "ok" as const, text: `→ opening ${path}` },
        ].slice(-20),
      );
      setUserLine("");
      window.setTimeout(() => router.push(path), 180);
      return;
    } else {
      setTermLines((prev) =>
        [...prev, { kind: "in" as const, text: cmd }, ...replies].slice(-20),
      );
    }
    setUserLine("");
  }

  let consumed = 0;
  const done = typed >= total;

  return (
    <div
      ref={cardRef}
      role="region"
      aria-label="Interactive code console"
      onClick={enterUserMode}
      className="flex h-[min(30rem,62vh)] w-full min-w-0 max-w-full flex-col overflow-hidden rounded-2xl border border-[#1e2a44] bg-[#070b12] shadow-[0_0_0_1px_rgba(125,162,255,0.12),0_24px_60px_rgba(0,0,0,0.45)] sm:h-[32rem]"
      style={{ transformStyle: "preserve-3d", perspective: 900 }}
    >
      {/* Title bar + clear tab */}
      <div className="flex min-w-0 shrink-0 items-center gap-2 border-b border-white/10 bg-[#0c121c] px-3 py-2.5 sm:px-4">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#ff5f57]" />
        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#febc2e]" />
        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#28c840]" />
        <span className="ml-1 min-w-0 flex-1 truncate text-center font-mono text-2xs text-slate-500">
          seemol.config.ts
        </span>
        <button
          type="button"
          onClick={onClearClick}
          className="shrink-0 rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-400 transition hover:border-[#5B8CFF]/50 hover:text-[#9BB6FF]"
          title="clear()"
        >
          Clear
        </button>
        <span className="hidden shrink-0 font-mono text-[10px] uppercase tracking-wider text-slate-600 sm:inline">
          {userMode ? "interactive" : "demo"}
        </span>
      </div>

      {/* Code pane — full snippet visible; quiet scroll if needed */}
      <pre
        ref={codeScrollRef}
        className="min-h-0 min-w-0 w-full flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pt-3 pb-3 font-mono text-[11px] leading-[1.55] whitespace-pre-wrap break-all [overflow-wrap:anywhere] [-ms-overflow-style:none] [scrollbar-width:none] sm:text-[12px] sm:leading-[1.6] [&::-webkit-scrollbar]:hidden"
      >
        <code className="block min-w-0 w-full max-w-full">
          <span className="text-slate-600">{site.codeSnippet.comment}</span>
          {"\n"}
          {lines.map((line, li) => {
            const rendered = line.map((tok, ti) => {
              const start = consumed;
              consumed += tok.v.length;
              const take = Math.max(
                0,
                Math.min(tok.v.length, typed - start),
              );
              if (take <= 0) return null;
              return (
                <span
                  key={ti}
                  className={TOKEN_CLASS[tok.t] ?? TOKEN_CLASS.plain}
                >
                  {tok.v.slice(0, take)}
                </span>
              );
            });
            consumed += 1;
            return (
              <span key={li} className="block max-w-full">
                {rendered}
                {"\n"}
              </span>
            );
          })}
          {!userMode && !done ? (
            <span className="inline-block h-[1.05em] w-[0.55em] translate-y-[0.18em] bg-[#5B8CFF]" />
          ) : null}
        </code>
      </pre>

      {/* Terminal — compact so code stays readable; quiet scroll */}
      {(showResult || userMode) && (
        <div className="flex h-[7.75rem] min-w-0 shrink-0 flex-col overflow-hidden border-t border-white/5 sm:h-[8.5rem]">
          <div
            ref={termScrollRef}
            className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 py-2 font-mono text-[11px] leading-relaxed break-all [overflow-wrap:anywhere] [-ms-overflow-style:none] [scrollbar-width:none] sm:text-[12px] [&::-webkit-scrollbar]:hidden"
          >
            <p className="max-w-full text-slate-500">
              <span className="text-[#5B8CFF]">$</span> node seemol.config.ts
            </p>
            <p className="mt-1 text-[#C4CEDF]">{CONSOLE_RESULT}</p>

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

          <div className="flex shrink-0 min-w-0 items-center gap-2 border-t border-white/5 px-4 py-2">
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
              placeholder={userMode ? "type a command…" : "click to write…"}
              className="min-w-0 flex-1 overflow-hidden bg-transparent text-[11px] text-[#C4CEDF] outline-none placeholder:text-slate-600 sm:text-[12.5px]"
            />
            <span
              className={`inline-block h-[1.05em] w-[0.55em] shrink-0 bg-[#5B8CFF] ${
                userMode ? "animate-caret" : "opacity-40"
              }`}
            />
          </div>
        </div>
      )}

      <div className="h-px shrink-0 bg-gradient-to-r from-transparent via-[#5B8CFF]/60 to-transparent" />
    </div>
  );
}
