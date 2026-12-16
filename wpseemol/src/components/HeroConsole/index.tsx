"use client";

import { gsap } from "gsap";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { introDone } from "@/lib/intro";
import {
  IDLE_RESUME_MS,
  LOOP_PAUSE_MS,
  TYPE_MS_PER_CHAR,
} from "./constants";
import { buildDemoSource, getDemoTokenLines } from "./demo-source";
import EditorPane from "./EditorPane";
import { runCommand } from "./run-command";
import { runSandbox } from "./sandbox";
import {
  appendCommandResult,
  seedTerminalText,
} from "./terminal-buffer";
import TerminalPane from "./TerminalPane";
import TitleBar from "./TitleBar";

/**
 * Professional split console:
 * - Top: real multi-line code editor
 * - Bottom: real multi-line terminal editor (no single-line `$` input)
 */
export default function HeroConsole() {
  const router = useRouter();
  const tokenLines = useMemo(() => getDemoTokenLines(), []);
  const demoSource = useMemo(
    () => buildDemoSource(tokenLines),
    [tokenLines],
  );

  const [editorText, setEditorText] = useState("");
  const [termText, setTermText] = useState("");
  const [showTerm, setShowTerm] = useState(false);
  const [userMode, setUserMode] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [editorFocused, setEditorFocused] = useState(false);

  const cardRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const terminalRef = useRef<HTMLTextAreaElement>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);
  const loopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userModeRef = useRef(false);
  const dirtyRef = useRef(false);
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
    if (cancelledRef.current || userModeRef.current || dirtyRef.current) return;
    clearTimers();
    setEditorText("");
    setTermText("");
    setShowTerm(false);

    const finish = (source: string) => {
      setEditorText(source);
      setShowTerm(true);
      const seeded = runSandbox(source);
      const outputs = seeded.out.length
        ? seeded.out
        : ["Let's build something great."];
      setTermText(seedTerminalText("node seemol.config.ts", outputs));
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish(demoSource);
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
        finish(demoSource);
        loopTimer.current = setTimeout(() => {
          if (
            !userModeRef.current
            && !dirtyRef.current
            && !cancelledRef.current
          ) {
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
      if (active === editorRef.current || active === terminalRef.current) {
        scheduleIdleResume();
        return;
      }
      if (dirtyRef.current) return;
      userModeRef.current = false;
      setUserMode(false);
      setEditorFocused(false);
      runDemo();
    }, IDLE_RESUME_MS);
  }, [runDemo]);

  const enterUserMode = useCallback(() => {
    userModeRef.current = true;
    setUserMode(true);
    clearTimers();
    setShowTerm(true);
    setEditorText((prev) => (prev.length ? prev : demoSource));
    setTermText((prev) =>
      prev.length
        ? prev
        : seedTerminalText(
            dirtyRef.current ? "node sandbox.ts" : "node seemol.config.ts",
            [],
          ),
    );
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

  function handleEditorChange(next: string) {
    enterUserMode();
    markDirty();
    setEditorText(next);
    scheduleIdleResume();
  }

  function handleTermSubmit(cmd: string, keptBuffer: string) {
    enterUserMode();
    const result = runCommand(cmd, editorText);

    if (result.clearEditor) {
      markDirty();
      setEditorText("");
    }
    if (result.resetDemo) {
      dirtyRef.current = false;
      setDirty(false);
      setEditorText(demoSource);
    }

    if (result.clear) {
      setTermText("$ ");
      scheduleIdleResume();
      window.requestAnimationFrame(() => {
        const el = terminalRef.current;
        if (!el) return;
        el.focus();
        el.selectionStart = el.selectionEnd = 2;
      });
      return;
    }

    if (result.nav) {
      const next = appendCommandResult(keptBuffer, cmd, [
        { kind: "out", text: `→ ${result.nav}` },
      ]);
      setTermText(next);
      scheduleIdleResume();
      window.setTimeout(() => router.push(result.nav!), 160);
      return;
    }

    const next = appendCommandResult(keptBuffer, cmd, result.lines);
    setTermText(next);
    scheduleIdleResume();
    window.requestAnimationFrame(() => {
      const el = terminalRef.current;
      if (!el) return;
      el.focus();
      el.selectionStart = el.selectionEnd = next.length;
      el.scrollTop = el.scrollHeight;
    });
  }

  return (
    <div
      ref={cardRef}
      role="region"
      aria-label="Code editor and terminal"
      className="flex h-[min(30rem,62vh)] w-full min-w-0 max-w-full flex-col overflow-hidden rounded-2xl border border-[#1e2a44] bg-[#070b12] shadow-[0_0_0_1px_rgba(125,162,255,0.12),0_24px_60px_rgba(0,0,0,0.45)] sm:h-[32rem]"
      style={{ transformStyle: "preserve-3d", perspective: 900 }}
    >
      <TitleBar
        filename={dirty ? "sandbox.ts" : "seemol.config.ts"}
        modeLabel={userMode ? "interactive" : "demo"}
      />

      <EditorPane
        value={editorText}
        editorRef={editorRef}
        autoScroll={!userMode && !editorFocused}
        onChange={handleEditorChange}
        onFocus={() => {
          enterUserMode();
          setEditorFocused(true);
        }}
        onBlur={() => setEditorFocused(false)}
        onActivity={scheduleIdleResume}
      />

      <TerminalPane
        value={termText}
        visible={showTerm || userMode}
        terminalRef={terminalRef}
        onChange={(next) => {
          enterUserMode();
          setTermText(next);
        }}
        onSubmitCommand={handleTermSubmit}
        onFocus={enterUserMode}
        onActivity={scheduleIdleResume}
      />
    </div>
  );
}
