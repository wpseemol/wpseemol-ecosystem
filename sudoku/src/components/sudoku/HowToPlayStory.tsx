"use client";

import { useEffect, useRef, useState } from "react";
import { FlairButton } from "@/components/FlairButton";
import {
  IconBook,
  IconChevron,
  IconGrid,
  IconPencil,
  IconScan,
  IconShield,
  IconTarget,
  IconTrophy,
  IconWarning,
} from "@/components/sudoku/icons";

const STEP_ICONS = [IconGrid, IconScan, IconTarget, IconPencil, IconWarning, IconTrophy];

function StoryBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <div className="sd-grid-bg absolute inset-0" />
      <div className="absolute -top-32 -right-24 size-96 rounded-full bg-brand/15 blur-3xl" />
      <div className="absolute -bottom-40 -left-24 size-96 rounded-full bg-signal/10 blur-3xl" />
      <span className="sd-float absolute top-6 right-[38%] hidden font-display text-8xl font-black text-brand/5 lg:block">
        5
      </span>
      <span className="sd-float absolute bottom-10 left-[44%] hidden font-display text-7xl font-black text-brand/5 lg:block"
        style={{ animationDelay: "-3s" }}
      >
        9
      </span>
    </div>
  );
}

const PUZZLE =
  "530070000600195000098000060800060003400803001700020006060000280000419005000080079";
const SOLUTION =
  "534678912672195348198342567859761423426853791713924856961537284287419635345286179";

const CENTER = 40;
const NOTE_CELLS: Record<number, number[]> = { 2: [1, 2, 4], 18: [1, 2] };
const WRONG_CELL = 37;
const WRONG_DIGIT = "8";
const CONFLICT_CELL = 39;
const UNIT_CYCLE = ["row", "column", "box"] as const;

const STEPS = [
  {
    tag: "Rule 01 · The 9×9 Grid",
    title: "Every row, column & 3×3 box holds 1–9 once",
    body: "A Sudoku board has nine rows, nine columns, and nine 3×3 boxes. No digit can repeat inside any of those three units.",
    tip: "Watching the board cycle through a row, column, and 3×3 box.",
  },
  {
    tag: "Rule 02 · Scan Peers",
    title: "Eliminate digits already visible",
    body: "Tap an empty cell and check its row, column, and box. Every number already present there is ruled out immediately.",
    tip: "Centre cell (R5, C5) already sees 1, 2, 3, 4, 6, 7, 8, and 9.",
  },
  {
    tag: "Rule 03 · Place Singles",
    title: "Lock in the only digit that fits",
    body: "Only 5 is missing for the centre cell, so 5 goes in! Matching digits highlight across the board to reveal your next move.",
    tip: "5 pops into the centre cell and highlights peer 5s.",
  },
  {
    tag: "Rule 04 · Pencil Notes",
    title: "Use Notes freely with zero mistake risk",
    body: "When 2 or 3 digits could fit, toggle Notes (or press N) to pencil in candidates. Notes never count as mistakes.",
    tip: "Two cells show small candidate notes (1,2,4 and 1,2).",
  },
  {
    tag: "Rule 05 · Disqualification",
    title: "3 mistakes disqualify the run",
    body: "Every wrong placement is tracked on the server. Reach 3 mistakes and the run is disqualified (0 Championship points).",
    tip: "Placing 8 in R5,C2 clashes with R5,C4 and triggers a mistake.",
  },
  {
    tag: "Rule 06 · Win & Claim",
    title: "Climb Easy → Medium → Hard & win monthly rewards",
    body: "Verified solves earn Championship points toward Monthly & Yearly titles, First-Solver credit, and a 30-day Free Winner Ad.",
    tip: "All 81 cells solved — Championship points & pattern claimed!",
  },
];

function peers(index: number): Set<number> {
  const r = Math.floor(index / 9);
  const c = index % 9;
  const set = new Set<number>();
  for (let i = 0; i < 9; i++) {
    set.add(r * 9 + i);
    set.add(i * 9 + c);
  }
  const br = r - (r % 3);
  const bc = c - (c % 3);
  for (let rr = br; rr < br + 3; rr++) {
    for (let cc = bc; cc < bc + 3; cc++) set.add(rr * 9 + cc);
  }
  return set;
}

function unitCells(kind: (typeof UNIT_CYCLE)[number], index: number): Set<number> {
  const r = Math.floor(index / 9);
  const c = index % 9;
  const set = new Set<number>();
  for (let i = 0; i < 9; i++) {
    if (kind === "row") set.add(r * 9 + i);
    if (kind === "column") set.add(i * 9 + c);
    if (kind === "box") {
      set.add((r - (r % 3) + Math.floor(i / 3)) * 9 + c - (c % 3) + (i % 3));
    }
  }
  return set;
}

function candidates(grid: string, index: number): string[] {
  const seen = new Set<string>();
  for (const p of peers(index)) seen.add(grid[p]);
  return "123456789".split("").filter((d) => !seen.has(d));
}

function withDigit(grid: string, index: number, digit: string) {
  return grid.slice(0, index) + digit + grid.slice(index + 1);
}

type Cell = {
  value: string;
  tone: "clue" | "placed" | "wrong" | "empty";
  unit: boolean;
  focus: boolean;
  used: boolean;
  same: boolean;
  conflict: boolean;
  notes: number[];
  animate: "pop" | "shake" | "fill" | null;
  delay: number;
};

export function HowToPlayStory() {
  const [step, setStep] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [tick, setTick] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [userGrid, setUserGrid] = useState<Record<number, string>>({});
  const [userMistakes, setUserMistakes] = useState(0);
  const [flash, setFlash] = useState<{ cell: number; digit: string } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const railRef = useRef<HTMLOListElement>(null);
  const ActiveIcon = STEP_ICONS[step]!;

  // Cycle unit highlight on Scene 1
  useEffect(() => {
    if (step !== 0) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1400);
    return () => window.clearInterval(id);
  }, [step]);

  // Smooth auto-story advance when user isn't actively picking a cell
  useEffect(() => {
    if (!autoPlay || pick != null) return;
    const id = window.setInterval(() => {
      setStep((s) => (s + 1) % STEPS.length);
      setNote(null);
    }, 4800);
    return () => window.clearInterval(id);
  }, [autoPlay, pick]);

  // Keep the active scene in view inside the phone carousel (horizontal only, never moves the page)
  useEffect(() => {
    const rail = railRef.current;
    if (!rail || rail.scrollWidth <= rail.clientWidth) return;
    const card = rail.querySelector<HTMLElement>(`[data-step="${step}"]`);
    if (!card) return;
    rail.scrollTo({
      left: card.offsetLeft - (rail.clientWidth - card.offsetWidth) / 2,
      behavior: "smooth",
    });
  }, [step]);

  useEffect(() => {
    if (!flash) return;
    const id = window.setTimeout(() => setFlash(null), 900);
    return () => window.clearTimeout(id);
  }, [flash]);

  const goTo = (n: number, pauseAuto = true) => {
    if (pauseAuto) setAutoPlay(false);
    setStep(n);
    setPick(null);
    setNote(null);
  };

  const solved = step === 5;
  let grid = step >= 2 ? withDigit(PUZZLE, CENTER, "5") : PUZZLE;
  if (!solved) {
    for (const [i, d] of Object.entries(userGrid)) {
      grid = withDigit(grid, Number(i), d);
    }
  }

  const storyFocus = step === 1 || step === 2 ? CENTER : step === 4 ? WRONG_CELL : null;
  const focusCell = pick ?? storyFocus;
  const unitKind = UNIT_CYCLE[tick % 3];
  const unit =
    pick != null
      ? peers(pick)
      : step === 0
        ? unitCells(unitKind, CENTER)
        : step === 1 || step === 2
          ? peers(CENTER)
          : step === 4
            ? unitCells("row", WRONG_CELL)
            : new Set<number>();
  const sameDigit =
    pick != null && grid[pick] !== "0" ? grid[pick] : step === 2 && pick == null ? "5" : null;

  const cells: Cell[] = Array.from({ length: 81 }, (_, i) => {
    const clue = PUZZLE[i] !== "0";
    let value = solved ? SOLUTION[i] : grid[i];
    let tone: Cell["tone"] = clue ? "clue" : value !== "0" ? "placed" : "empty";
    let animate: Cell["animate"] = null;
    let delay = 0;

    if (solved && !clue) {
      animate = "fill";
      delay = (Math.floor(i / 9) + (i % 9)) * 35;
    }
    if (step === 2 && i === CENTER && pick == null) animate = "pop";
    if (!solved && userGrid[i] && pick === i) animate = "pop";

    if (step === 4 && pick == null && i === WRONG_CELL) {
      value = WRONG_DIGIT;
      tone = "wrong";
      animate = "shake";
    }
    if (flash && flash.cell === i) {
      value = flash.digit;
      tone = "wrong";
      animate = "shake";
    }

    return {
      value: value === "0" ? "" : value,
      tone,
      unit: unit.has(i),
      focus: focusCell === i,
      used: pick == null && step === 1 && unit.has(i) && value !== "0",
      same: !!sameDigit && value === sameDigit && i !== focusCell,
      conflict: pick == null && step === 4 && i === CONFLICT_CELL,
      notes: !solved && step >= 3 && value === "0" ? (NOTE_CELLS[i] ?? []) : [],
      animate,
      delay,
    };
  });

  const pickOpen = pick != null && grid[pick] === "0" && !solved;
  const pickOptions = pickOpen ? candidates(grid, pick) : [];
  const mistakes =
    pick != null || userMistakes > 0 ? userMistakes : step >= 4 && !solved ? 1 : 0;

  let caption: string;
  if (note) caption = note;
  else if (pick != null) {
    const r = Math.floor(pick / 9) + 1;
    const c = (pick % 9) + 1;
    caption = pickOpen
      ? `Row ${r}, Col ${c} — legal digits: ${pickOptions.join(", ") || "none"}. Tap a number below to test!`
      : `Row ${r}, Col ${c} already holds ${grid[pick]}. Tap any empty cell to try a move.`;
  } else if (step === 0) {
    caption = `Highlighting one ${unitKind} — must contain 1 through 9 once each.`;
  } else {
    caption = STEPS[step].tip;
  }

  const choose = (digit: string) => {
    if (pick == null) return;
    setAutoPlay(false);
    if (SOLUTION[pick] === digit) {
      setUserGrid((g) => ({ ...g, [pick]: digit }));
      setNote(`Correct! ${digit} belongs in that cell.`);
      return;
    }
    const next = userMistakes + 1;
    setFlash({ cell: pick, digit });
    if (next >= 3) {
      setUserMistakes(0);
      setUserGrid({});
      setPick(null);
      setNote("3 mistakes reached — Disqualified! Demo board reset so you can keep trying.");
    } else {
      setUserMistakes(next);
      setNote(
        candidates(grid, pick).includes(digit)
          ? `${digit} isn't the true solution here — Mistake ${next}/3.`
          : `${digit} already exists in this row, column, or box — Mistake ${next}/3.`,
      );
    }
  };

  const select = (i: number) => {
    setAutoPlay(false);
    setNote(null);
    setPick((p) => (p === i ? null : i));
  };

  return (
    <section
      id="how-to-play"
      aria-labelledby="how-to-play-title"
      className="relative isolate scroll-mt-20 overflow-hidden rounded-3xl border border-line bg-elev p-4 sm:p-8 lg:p-10"
    >
      <StoryBackdrop />

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5 sm:pb-6">
        <div className="flex max-w-2xl items-start gap-3.5 sm:gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-brand-400 to-brand-700 text-white shadow-lg shadow-brand/30 sm:size-12">
            <IconBook className="size-5.5" />
          </span>
          <div>
            <p className="font-mono text-2xs tracking-widest text-brand-ink uppercase">
              Interactive Story Guide
            </p>
            <h2
              id="how-to-play-title"
              className="mt-1 font-display text-xl font-extrabold tracking-tight text-body sm:text-4xl"
            >
              How Sudoku works
              <span className="hidden sm:inline"> — click any scene or cell</span>
            </h2>
            <p className="mt-1.5 text-sm text-muted sm:text-base">
              <span className="sm:hidden">Swipe the scenes or tap a cell on the board.</span>
              <span className="hidden sm:inline">
                Pick a chapter to watch the board animate, or click any empty square to
                place numbers yourself.
              </span>
            </p>
          </div>
        </div>

        <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-start">
          <button
            type="button"
            onClick={() => setAutoPlay((v) => !v)}
            className={`inline-flex h-9 items-center gap-2 rounded-full border px-3.5 font-mono text-2xs font-semibold tracking-wider uppercase transition-colors ${
              autoPlay
                ? "border-brand/50 bg-brand/15 text-brand-ink"
                : "border-line bg-surface text-muted hover:text-body"
            }`}
          >
            <span
              className={`size-2 rounded-full ${autoPlay ? "animate-pulse bg-brand" : "bg-muted"}`}
            />
            {autoPlay ? "Auto story: On" : "Auto story: Paused"}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => goTo((step - 1 + STEPS.length) % STEPS.length)}
              aria-label="Previous scene"
              className="grid size-9 place-items-center rounded-full border border-line bg-surface text-body transition-colors hover:border-brand active:scale-95"
            >
              <IconChevron className="size-4 rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => goTo((step + 1) % STEPS.length)}
              aria-label="Next scene"
              className="grid size-9 place-items-center rounded-full border border-line bg-surface text-body transition-colors hover:border-brand active:scale-95"
            >
              <IconChevron className="size-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-5 sm:mt-6 sm:gap-6 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:items-stretch lg:gap-8">
        {/* Scenes: swipe carousel on phones, 2×3 grid from sm */}
        <div className="flex min-w-0 flex-col justify-between gap-3">
          <ol
            ref={railRef}
            className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-4 pb-1 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden"
          >
            {STEPS.map((s, i) => {
              const active = i === step;
              const Icon = STEP_ICONS[i]!;
              return (
                <li
                  key={s.title}
                  data-step={i}
                  className="flex w-4/5 shrink-0 snap-center sm:w-auto"
                >
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    aria-current={active ? "step" : undefined}
                    className={`group relative flex w-full flex-col overflow-hidden rounded-2xl border p-4 text-left transition-all duration-300 active:scale-[0.98] ${
                      active
                        ? "border-brand/55 bg-surface shadow-[0_16px_38px_-24px_rgb(27_99_255/0.6)]"
                        : "border-line bg-ink/40 hover:border-brand/30 hover:bg-surface/60"
                    }`}
                  >
                    {active ? (
                      <span
                        aria-hidden
                        className="pointer-events-none absolute -top-10 -right-10 size-28 rounded-full bg-brand/20 blur-2xl"
                      />
                    ) : null}
                    <div className="relative flex items-center justify-between gap-2">
                      <span
                        className={`grid size-10 shrink-0 place-items-center rounded-xl transition-colors ${
                          active
                            ? "bg-linear-to-br from-brand-400 to-brand-700 text-white shadow-md shadow-brand/30"
                            : i < step
                              ? "border border-brand/40 bg-brand/10 text-brand-ink"
                              : "border border-line bg-elev text-muted group-hover:text-body"
                        }`}
                      >
                        <Icon className="size-5" />
                      </span>
                      <span className="flex items-center gap-1.5">
                        {active ? (
                          <span className="flex items-center gap-1 rounded-full bg-brand/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-brand-ink">
                            <span className="size-1.5 animate-pulse rounded-full bg-brand" />
                            Live
                          </span>
                        ) : null}
                        <span className="font-mono text-2xs text-muted">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                      </span>
                    </div>
                    <span className="relative mt-3 font-mono text-2xs tracking-wider text-brand-ink uppercase">
                      {s.tag.split("·")[1]?.trim() ?? s.tag}
                    </span>
                    <h3 className="relative mt-1 font-display text-base leading-snug font-bold text-body">
                      {s.title}
                    </h3>
                    <p
                      className={`relative mt-1.5 text-xs leading-relaxed transition-colors sm:text-[13px] ${
                        active ? "text-body/90" : "text-muted"
                      }`}
                    >
                      {s.body}
                    </p>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="relative flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border border-brand/30 bg-linear-to-r from-brand/15 via-surface to-surface px-4 py-3.5 sm:px-5">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/20 text-brand-ink">
                <IconShield className="size-5" />
              </span>
              <div>
                <p className="font-display text-sm font-bold text-body">
                  Ready for a verified server puzzle?
                </p>
                <p className="text-xs text-muted">
                  Every run counts toward Monthly &amp; Yearly titles.
                </p>
              </div>
            </div>
            <FlairButton
              href="/play"
              variant="primary"
              className="w-full px-5! py-2.5! text-sm! sm:w-auto"
            >
              Open Playground
            </FlairButton>
          </div>
        </div>

        {/* Board stage — first on phones */}
        <div className="relative -order-1 flex flex-col justify-between overflow-hidden rounded-2xl border border-line bg-surface p-3 sm:p-6 lg:order-0">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-10 top-0 h-px bg-linear-to-r from-transparent via-brand-500/70 to-transparent"
          />
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 sm:mb-3.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/15 px-3 py-1 font-mono text-2xs font-semibold tracking-wider text-brand-ink uppercase">
                <ActiveIcon className="size-3.5" />
                Scene {step + 1} / {STEPS.length}
              </span>
              {pick != null ? (
                <button
                  type="button"
                  onClick={() => {
                    setPick(null);
                    setNote(null);
                  }}
                  className="rounded-full border border-line bg-elev px-2.5 py-1 font-mono text-2xs text-muted hover:text-body"
                >
                  Reset focus
                </button>
              ) : null}
            </div>
            <span
              className="flex items-center gap-1.5"
              aria-label={`Mistakes ${mistakes} of 3`}
            >
              <span className="font-mono text-2xs text-muted">Mistakes</span>
              {[0, 1, 2].map((m) => (
                <span
                  key={m}
                  className={`size-2.5 rounded-full transition-colors ${
                    m < mistakes ? "bg-danger" : "bg-line"
                  }`}
                />
              ))}
            </span>
          </div>

          <div
            role="group"
            aria-label="Interactive sudoku demo"
            className="relative mx-auto grid aspect-square w-full max-w-md grid-cols-9 overflow-hidden rounded-xl border-2 border-body/60 bg-elev shadow-xl shadow-black/20"
          >
            {cells.map((cell, i) => {
              const r = Math.floor(i / 9);
              const c = i % 9;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => select(i)}
                  aria-label={`Row ${r + 1}, column ${c + 1}${
                    cell.value ? `, ${cell.value}` : ", empty"
                  }`}
                  aria-pressed={pick === i}
                  className={`relative grid place-items-center font-mono text-sm font-semibold transition-colors duration-200 sm:text-base lg:text-lg ${
                    c === 2 || c === 5
                      ? "border-r-2 border-r-body/60"
                      : c < 8
                        ? "border-r border-r-line"
                        : ""
                  } ${
                    r === 2 || r === 5
                      ? "border-b-2 border-b-body/60"
                      : r < 8
                        ? "border-b border-b-line"
                        : ""
                  } ${
                    cell.focus && cell.tone === "wrong"
                      ? "z-1 ring-2 ring-danger ring-inset"
                      : cell.focus
                        ? "z-1 bg-brand-500/30 ring-2 ring-brand-500 ring-inset"
                        : cell.conflict
                          ? "bg-danger/20 ring-2 ring-danger ring-inset"
                          : cell.used || cell.same
                            ? "bg-brand-500/20"
                            : cell.unit
                              ? "bg-brand-500/10"
                              : "hover:bg-brand-500/10"
                  } ${
                    cell.tone === "wrong"
                      ? "text-danger"
                      : cell.tone === "placed"
                        ? "text-brand-ink"
                        : cell.used || cell.same
                          ? "text-brand-ink"
                          : "text-body"
                  } ${cell.tone === "wrong" ? "bg-danger/15" : ""}`}
                >
                  {cell.value ? (
                    <span
                      key={`${step}-${cell.value}-${cell.tone}`}
                      className={
                        cell.animate === "pop" || cell.animate === "fill"
                          ? "sd-pop"
                          : cell.animate === "shake"
                            ? "sd-shake"
                            : undefined
                      }
                      style={
                        cell.delay ? { animationDelay: `${cell.delay}ms` } : undefined
                      }
                    >
                      {cell.value}
                    </span>
                  ) : cell.notes.length ? (
                    <span
                      className="sd-rise absolute inset-0 grid grid-cols-3 p-0.5 text-brand-ink"
                      style={{
                        fontSize: "clamp(0.45rem, 1.1vw, 0.68rem)",
                        lineHeight: 1,
                      }}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                        <span key={n} className="grid place-items-center">
                          {cell.notes.includes(n) ? n : ""}
                        </span>
                      ))}
                    </span>
                  ) : null}
                </button>
              );
            })}

            {solved ? (
              <div className="pointer-events-none absolute inset-0 grid place-items-center bg-ink/25 backdrop-blur-[1px]">
                <span
                  className="sd-pop rounded-full bg-brand px-5 py-2.5 font-display text-sm font-bold text-white shadow-xl shadow-brand/40 sm:text-base"
                  style={{ animationDelay: "700ms" }}
                >
                  Solved · Championship Points Earned
                </span>
              </div>
            ) : null}
          </div>

          <p
            key={caption}
            aria-live="polite"
            className="sd-rise mt-4 rounded-xl border border-line bg-elev px-3.5 py-2.5 text-center text-xs font-medium text-body sm:text-sm"
          >
            {caption}
          </p>

          {pickOpen ? (
            <div className="mt-3 grid grid-cols-9 gap-1.5">
              {"123456789".split("").map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => choose(d)}
                  className={`h-10 rounded-lg border font-mono text-sm font-semibold transition-colors ${
                    pickOptions.includes(d)
                      ? "border-brand/50 bg-brand/15 text-brand-ink hover:bg-brand hover:text-white"
                      : "border-line bg-elev text-muted hover:border-danger hover:text-danger"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-line bg-elev px-2.5 py-2">
                <p className="font-mono text-2xs text-brand-ink uppercase">Easy</p>
                <p className="text-xs font-semibold text-body">100+ pts</p>
              </div>
              <div className="rounded-xl border border-line bg-elev px-2.5 py-2">
                <p className="font-mono text-2xs text-brand-ink uppercase">Medium</p>
                <p className="text-xs font-semibold text-body">220+ pts</p>
              </div>
              <div className="rounded-xl border border-line bg-elev px-2.5 py-2">
                <p className="font-mono text-2xs text-brand-ink uppercase">Hard</p>
                <p className="text-xs font-semibold text-body">400+ pts</p>
              </div>
            </div>
          )}

          <div className="mt-4 flex items-center justify-center gap-1.5">
            {STEPS.map((s, i) => (
              <button
                key={s.title}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Scene ${i + 1}: ${s.title}`}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  i === step ? "w-7 bg-brand" : "w-2 bg-line hover:bg-muted"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
