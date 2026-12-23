"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const PUZZLE = "530070000600195000098000060800060003400803001700020006060000280000419005000080079";
const SOLUTION = "534678912672195348198342567859761423426853791713924856961537284287419635345286179";

const CENTER = 40;
const NOTE_CELLS: Record<number, number[]> = { 2: [1, 2, 4], 18: [1, 2] };
const WRONG_CELL = 37;
const WRONG_DIGIT = "8";
const CONFLICT_CELL = 39;
const UNIT_CYCLE = ["row", "column", "box"] as const;

const STEPS = [
  {
    title: "Meet the board",
    body: "A sudoku is a 9×9 grid split into nine 3×3 boxes. Every row, every column and every box must end up holding the digits 1 to 9 exactly once.",
    tip: "Watch the board light up a row, a column, then a box.",
  },
  {
    title: "Look at one empty cell",
    body: "Pick an empty square and scan its row, its column and its box. Every digit you can already see there is ruled out for that square.",
    tip: "The centre cell already sees 1, 2, 3, 4, 6, 7, 8 and 9.",
  },
  {
    title: "Place the only fit",
    body: "When just one digit is left, that's the answer. Tap the cell, then the number. Every matching digit lights up so you can spot the next move.",
    tip: "Only 5 fits the centre, so it goes in.",
  },
  {
    title: "Pencil in notes",
    body: "Not sure yet? Turn on Notes (or press N) and jot the possible digits in small print. Notes never count as mistakes, so use them freely.",
    tip: "Two cells now show their candidates as notes.",
  },
  {
    title: "Three mistakes and it's over",
    body: "Every wrong number is counted. Here an 8 can't go in row 5 because the row already has one. Make three mistakes and the run is destroyed.",
    tip: "Wrong digits flash red and fill a mistake dot.",
  },
  {
    title: "Solve it, claim it",
    body: "Fill all 81 cells to win. The next puzzle gets harder (Easy → Medium → Hard), and if you're the first to solve a pattern, it's credited to your profile for good.",
    tip: "Solved: the pattern is yours.",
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
    if (kind === "box") set.add((r - (r % 3) + Math.floor(i / 3)) * 9 + c - (c % 3) + (i % 3));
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
  const [tick, setTick] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [userGrid, setUserGrid] = useState<Record<number, string>>({});
  const [userMistakes, setUserMistakes] = useState(0);
  const [flash, setFlash] = useState<{ cell: number; digit: string } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const stepRefs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const wide = window.matchMedia("(min-width: 64rem)").matches;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const n = Number((entry.target as HTMLElement).dataset.step);
          setStep(n);
          setPick(null);
          setNote(null);
        }
      },
      { rootMargin: wide ? "-48% 0px -48% 0px" : "-68% 0px -28% 0px" },
    );
    for (const el of stepRefs.current) if (el) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (step !== 0) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1500);
    return () => window.clearInterval(id);
  }, [step]);

  useEffect(() => {
    if (!flash) return;
    const id = window.setTimeout(() => setFlash(null), 900);
    return () => window.clearTimeout(id);
  }, [flash]);

  const goTo = (n: number) => {
    setStep(n);
    setPick(null);
    setNote(null);
    stepRefs.current[n]?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const solved = step === 5;
  let grid = step >= 2 ? withDigit(PUZZLE, CENTER, "5") : PUZZLE;
  if (!solved) {
    for (const [i, d] of Object.entries(userGrid)) grid = withDigit(grid, Number(i), d);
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
      delay = (Math.floor(i / 9) + (i % 9)) * 45;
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
  const mistakes = pick != null || userMistakes > 0 ? userMistakes : step >= 4 && !solved ? 1 : 0;

  let caption: string;
  if (note) caption = note;
  else if (pick != null) {
    const r = Math.floor(pick / 9) + 1;
    const c = (pick % 9) + 1;
    caption = pickOpen
      ? `Row ${r}, column ${c} can be ${pickOptions.join(", ") || "nothing — undo a guess"}.`
      : `Row ${r}, column ${c} is already ${grid[pick]}. Tap an empty cell.`;
  } else if (step === 0) caption = `Highlighted: one ${unitKind}. It needs 1–9, once each.`;
  else caption = STEPS[step].tip;

  const choose = (digit: string) => {
    if (pick == null) return;
    if (SOLUTION[pick] === digit) {
      setUserGrid((g) => ({ ...g, [pick]: digit }));
      setNote(`Nice — ${digit} is right.`);
      return;
    }
    const next = userMistakes + 1;
    setFlash({ cell: pick, digit });
    if (next >= 3) {
      setUserMistakes(0);
      setUserGrid({});
      setPick(null);
      setNote("Three mistakes: run destroyed. The demo board has been reset.");
    } else {
      setUserMistakes(next);
      setNote(
        candidates(grid, pick).includes(digit)
          ? `${digit} fits for now but isn't the answer here. Mistake ${next}/3.`
          : `${digit} is already in this row, column or box. Mistake ${next}/3.`,
      );
    }
  };

  const select = (i: number) => {
    setNote(null);
    setPick((p) => (p === i ? null : i));
  };

  return (
    <section id="how-to-play" aria-labelledby="how-to-play-title" className="scroll-mt-20">
      <div className="max-w-2xl">
        <p className="font-mono text-2xs tracking-widest text-brand-ink uppercase">How to play</p>
        <h2
          id="how-to-play-title"
          className="mt-2 font-display text-3xl font-extrabold tracking-tight text-body sm:text-4xl"
        >
          Learn Sudoku in six short scenes
        </h2>
        <p className="mt-3 text-sm text-muted sm:text-base">
          Scroll through the story and the board follows along. Tap any empty
          cell on the board to try a move yourself.
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:mt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-14 xl:grid-cols-[minmax(0,1fr)_minmax(0,34rem)]">
        <div className="sticky top-16 z-10 order-1 self-start lg:top-24 lg:order-2">
          <div className="rounded-2xl border border-line bg-elev/90 p-3 shadow-2xl shadow-black/20 backdrop-blur-md sm:p-4 lg:p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="font-mono text-2xs tracking-widest text-muted uppercase">
                Scene {step + 1}/6
              </span>
              <span className="flex items-center gap-1.5" aria-label={`Mistakes ${mistakes} of 3`}>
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
              className="relative mx-auto grid aspect-square w-full max-w-60 grid-cols-9 overflow-hidden rounded-xl border-2 border-body/60 bg-surface sm:max-w-72 lg:max-w-none"
            >
              {cells.map((cell, i) => {
                const r = Math.floor(i / 9);
                const c = i % 9;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => select(i)}
                    aria-label={`Row ${r + 1}, column ${c + 1}${cell.value ? `, ${cell.value}` : ", empty"}`}
                    aria-pressed={pick === i}
                    className={`relative grid place-items-center font-mono text-xs font-semibold transition-colors duration-300 sm:text-sm lg:text-lg ${
                      c === 2 || c === 5 ? "border-r-2 border-r-body/60" : c < 8 ? "border-r border-r-line" : ""
                    } ${r === 2 || r === 5 ? "border-b-2 border-b-body/60" : r < 8 ? "border-b border-b-line" : ""} ${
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
                        style={cell.delay ? { animationDelay: `${cell.delay}ms` } : undefined}
                      >
                        {cell.value}
                      </span>
                    ) : cell.notes.length ? (
                      <span
                        className="sd-rise absolute inset-0 grid grid-cols-3 p-0.5 text-brand-ink"
                        style={{ fontSize: "clamp(0.45rem, 1.3vw, 0.7rem)", lineHeight: 1 }}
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
                <div className="pointer-events-none absolute inset-0 grid place-items-center">
                  <span
                    className="sd-pop rounded-full bg-brand px-4 py-2 font-display text-sm font-bold text-white shadow-xl shadow-brand/40 sm:text-base"
                    style={{ animationDelay: "900ms" }}
                  >
                    Solved · first-solver credit
                  </span>
                </div>
              ) : null}
            </div>

            <p
              key={caption}
              aria-live="polite"
              className="sd-rise mt-3 min-h-10 text-center text-xs text-body sm:text-sm"
            >
              {caption}
            </p>

            {pickOpen ? (
              <div className="mt-2 grid grid-cols-9 gap-1">
                {"123456789".split("").map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => choose(d)}
                    className={`rounded-md border py-1.5 font-mono text-xs font-semibold transition-colors sm:text-sm ${
                      pickOptions.includes(d)
                        ? "border-brand/50 bg-brand/10 text-brand-ink hover:bg-brand hover:text-white"
                        : "border-line text-muted hover:border-danger hover:text-danger"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            ) : null}

            <div className="mt-3 flex items-center justify-center gap-1.5">
              {STEPS.map((s, i) => (
                <button
                  key={s.title}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={`Scene ${i + 1}: ${s.title}`}
                  aria-current={i === step ? "step" : undefined}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i === step ? "w-6 bg-brand" : "w-1.5 bg-line hover:bg-muted"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <ol className="relative order-2 lg:order-1">
          <span aria-hidden className="absolute top-2 bottom-2 left-4 w-px bg-line" />
          <span
            aria-hidden
            className="absolute top-2 left-4 w-px bg-brand transition-all duration-500"
            style={{ height: `calc(${(step / (STEPS.length - 1)) * 100}% - 1rem)` }}
          />
          {STEPS.map((s, i) => {
            const active = i === step;
            return (
              <li
                key={s.title}
                ref={(el) => {
                  stepRefs.current[i] = el;
                }}
                data-step={i}
                className="relative flex min-h-[55vh] items-start gap-5 lg:min-h-[70vh] lg:items-center"
              >
                <button
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={`Show scene ${i + 1}`}
                  className={`relative z-1 grid size-8 shrink-0 place-items-center rounded-full border font-mono text-xs font-bold transition-all duration-300 ${
                    active
                      ? "scale-110 border-brand bg-brand text-white shadow-lg shadow-brand/40"
                      : i < step
                        ? "border-brand/60 bg-elev text-brand-ink"
                        : "border-line bg-elev text-muted"
                  }`}
                >
                  {i + 1}
                </button>
                <article
                  className={`max-w-xl rounded-2xl border p-5 transition-all duration-500 sm:p-6 ${
                    active
                      ? "border-brand/40 bg-elev opacity-100 shadow-xl shadow-brand/10"
                      : "border-transparent opacity-55"
                  }`}
                >
                  <p className="font-mono text-2xs tracking-widest text-brand-ink uppercase">
                    Scene {i + 1}
                  </p>
                  <h3 className="mt-1.5 font-display text-xl font-bold text-body sm:text-2xl">
                    {s.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-body sm:text-base">{s.body}</p>
                  {i === STEPS.length - 1 ? (
                    <Link
                      href="/play"
                      className="mt-5 inline-flex rounded-full bg-brand px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand/25 hover:bg-brand-600"
                    >
                      Start your first puzzle
                    </Link>
                  ) : null}
                </article>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
