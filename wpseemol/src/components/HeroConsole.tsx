"use client";

import { gsap } from "gsap";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import site from "@/data/site.json";
import { introDone } from "@/lib/intro";

type Token = { t: string; v: string };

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
const IDLE_RESUME_MS = 10000;
const TYPE_MS_PER_CHAR = 28;

/**
 * Hero console: types the snippet, prints console.log output, loops.
 * User click/type pauses the loop; idle resumes the demo.
 */
export default function HeroConsole() {
  const lines = site.codeSnippet.lines as Token[][];
  const total = lines.reduce(
    (sum, l) => sum + l.reduce((s, t) => s + t.v.length, 0) + 1,
    0,
  );

  const [typed, setTyped] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const [userMode, setUserMode] = useState(false);
  const [userLine, setUserLine] = useState("");
  const [userOutput, setUserOutput] = useState<string[]>([]);

  const cardRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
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

  const runDemo = useCallback(() => {
    if (cancelledRef.current || userModeRef.current) return;
    clearTimers();
    setTyped(0);
    setShowResult(false);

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

  const enterUserMode = useCallback(() => {
    userModeRef.current = true;
    setUserMode(true);
    clearTimers();
    setTyped(total);
    setShowResult(true);
    inputRef.current?.focus();

    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => {
      userModeRef.current = false;
      setUserMode(false);
      setUserLine("");
      setUserOutput([]);
      runDemo();
    }, IDLE_RESUME_MS);
  }, [clearTimers, runDemo, total]);

  const bumpIdle = useCallback(() => {
    if (!userModeRef.current) return;
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => {
      userModeRef.current = false;
      setUserMode(false);
      setUserLine("");
      setUserOutput([]);
      runDemo();
    }, IDLE_RESUME_MS);
  }, [runDemo]);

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

  // Pointer tilt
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

  function onUserKey(e: KeyboardEvent<HTMLInputElement>) {
    bumpIdle();
    if (e.key !== "Enter") return;
    e.preventDefault();
    const cmd = userLine.trim();
    if (!cmd) return;
    setUserOutput((prev) => [
      ...prev.slice(-4),
      `› ${cmd}`,
      cmd.toLowerCase().includes("help")
        ? "try: seemol.status | clear | hire"
        : cmd.toLowerCase() === "clear"
          ? "(cleared)"
          : cmd.toLowerCase().includes("hire")
            ? "→ /contact — let's talk."
            : cmd.toLowerCase().includes("status")
              ? "status: available"
              : `// ${CONSOLE_RESULT}`,
    ]);
    if (cmd.toLowerCase() === "clear") setUserOutput([]);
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
      className="overflow-hidden rounded-2xl border border-[#1e2a44] bg-[#070b12] shadow-[0_0_0_1px_rgba(125,162,255,0.12),0_24px_60px_rgba(0,0,0,0.45)]"
      style={{ transformStyle: "preserve-3d", perspective: 900 }}
    >
      <div className="flex items-center gap-2 border-b border-white/10 bg-[#0c121c] px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        <span className="ml-2 flex-1 text-center font-mono text-2xs text-slate-500">
          seemol.config.ts
        </span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-600">
          {userMode ? "interactive" : "demo"}
        </span>
      </div>

      <pre className="overflow-x-auto px-4 pt-5 pb-2 font-mono text-[12px] leading-[1.75] sm:text-[13px]">
        <code>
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
              <span key={li}>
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

      {(showResult || userMode) && (
        <div className="border-t border-white/5 px-4 py-3 font-mono text-[12px] sm:text-[13px]">
          <p className="text-slate-500">
            <span className="text-[#5B8CFF]">›</span> node seemol.config.ts
          </p>
          <p className="mt-1 text-[#C4CEDF]">{CONSOLE_RESULT}</p>
          {userOutput.map((line, i) => (
            <p
              key={`${i}-${line.slice(0, 12)}`}
              className="mt-1 text-slate-400"
            >
              {line}
            </p>
          ))}
          <div className="mt-2 flex items-center gap-2">
            <span className="text-[#5B8CFF]">›</span>
            <input
              ref={inputRef}
              value={userLine}
              onChange={(e) => {
                setUserLine(e.target.value);
                bumpIdle();
              }}
              onKeyDown={onUserKey}
              onFocus={enterUserMode}
              spellCheck={false}
              autoComplete="off"
              aria-label="Console input"
              placeholder={userMode ? "type a command…" : "click to write…"}
              className="min-w-0 flex-1 bg-transparent text-[#C4CEDF] outline-none placeholder:text-slate-600"
            />
            <span
              className={`inline-block h-[1.05em] w-[0.55em] bg-[#5B8CFF] ${
                userMode ? "animate-caret" : "opacity-40"
              }`}
            />
          </div>
        </div>
      )}

      <div className="h-px bg-gradient-to-r from-transparent via-[#5B8CFF]/60 to-transparent" />
    </div>
  );
}
