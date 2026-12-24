"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

type Tactic = {
    id: string;
    title: string;
    summary: string;
    /** Cell indexes 0–8; X moves first, then they alternate. */
    moves: number[];
    line: number[] | null;
    result: string;
};

const TACTICS: Tactic[] = [
    {
        id: "corner",
        title: "Corner opening",
        summary:
            "Open in a corner. If O answers on an edge instead of the centre, X takes the centre and builds a fork.",
        moves: [0, 1, 4, 8, 6, 3, 2],
        line: [2, 4, 6],
        result: "X wins on the diagonal",
    },
    {
        id: "fork",
        title: "Opposite-corner fork",
        summary:
            "X takes two opposite corners. When O answers in another corner, X makes two lines of two at once — O can only block one.",
        moves: [0, 4, 8, 2, 6, 3, 7],
        line: [6, 7, 8],
        result: "X wins on the bottom row",
    },
    {
        id: "draw",
        title: "Perfect defence",
        summary:
            "Playing O? Take the centre, answer opposite corners with an edge, and block every line of two. Perfect play ends in a draw.",
        moves: [0, 4, 8, 1, 7, 6, 2, 5, 3],
        line: null,
        result: "Draw — nobody can win",
    },
];

const STEP_MS = 750;
const HOLD_STEPS = 4;

export function StrategyBoards() {
    const [active, setActive] = useState(0);
    const [step, setStep] = useState(0);
    const reduced = useSyncExternalStore(
        () => () => {},
        () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        () => false,
    );
    const tactic = TACTICS[active];
    const total = tactic.moves.length;

    useEffect(() => {
        if (reduced) return;
        const id = window.setInterval(() => {
            setStep((s) => (s >= total + HOLD_STEPS ? 0 : s + 1));
        }, STEP_MS);
        return () => window.clearInterval(id);
    }, [active, total, reduced]);

    const effectiveStep = reduced ? total : step;
    const shown = Math.min(effectiveStep, total);
    const cells: ("X" | "O" | null)[] = Array(9).fill(null);
    tactic.moves.slice(0, shown).forEach((cell, i) => {
        cells[cell] = i % 2 === 0 ? "X" : "O";
    });
    const done = shown === total;
    const lastCell = shown > 0 ? tactic.moves[shown - 1] : -1;

    return (
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)] lg:gap-12">
            <div role="tablist" aria-label="Tic-tac-toe tactics" className="grid gap-3">
                {TACTICS.map((t, i) => {
                    const on = i === active;
                    return (
                        <button
                            key={t.id}
                            type="button"
                            role="tab"
                            aria-selected={on}
                            aria-controls="strategy-board"
                            onClick={() => {
                                setActive(i);
                                setStep(0);
                            }}
                            className={cn(
                                "group relative overflow-hidden rounded-card border p-4 text-left transition-all duration-300 sm:p-5",
                                on
                                    ? "border-brand-400/60 bg-elev shadow-[0_18px_50px_-28px_var(--brand-500)]"
                                    : "border-line bg-transparent hover:border-brand-400/35 hover:bg-elev/60",
                            )}
                        >
                            <span className="flex items-center gap-3">
                                <span
                                    className={cn(
                                        "grid size-8 shrink-0 place-items-center rounded-lg border font-mono text-xs transition-colors",
                                        on
                                            ? "border-brand-400 bg-brand-500 text-white"
                                            : "border-line text-muted group-hover:text-body",
                                    )}
                                >
                                    0{i + 1}
                                </span>
                                <span className="font-display text-base font-bold text-body sm:text-lg">
                                    {t.title}
                                </span>
                            </span>
                            <span className="mt-2 block text-sm leading-relaxed text-muted">
                                {t.summary}
                            </span>
                            {on && (
                                <span
                                    className="strategy-progress absolute inset-x-0 bottom-0 h-0.5 bg-linear-to-r from-brand-500 to-signal"
                                    style={{ transform: `scaleX(${Math.min(effectiveStep / total, 1)})` }}
                                    aria-hidden
                                />
                            )}
                        </button>
                    );
                })}
            </div>

            <div className="mx-auto w-full max-w-sm">
                <div
                    id="strategy-board"
                    role="img"
                    aria-label={`${tactic.title}: ${tactic.result}`}
                    className="strategy-board relative grid aspect-square grid-cols-3 gap-2 rounded-[1.4rem] border border-line bg-elev p-3 sm:gap-2.5 sm:p-4"
                >
                    {cells.map((mark, i) => {
                        const win = done && tactic.line?.includes(i);
                        return (
                            <div
                                key={i}
                                className={cn(
                                    "relative grid place-items-center rounded-xl border border-line bg-surface font-display text-5xl font-extrabold transition-all duration-300 sm:text-6xl",
                                    win && "strategy-win border-brand-400/70",
                                    i === lastCell && !done && "ring-2 ring-brand-400/40",
                                )}
                            >
                                {mark && (
                                    <span
                                        key={`${active}-${i}-${mark}`}
                                        className={cn(
                                            "strategy-mark",
                                            mark === "X" ? "text-brand-ink" : "text-brand-400",
                                        )}
                                    >
                                        {mark}
                                    </span>
                                )}
                            </div>
                        );
                    })}
                </div>
                <p
                    className={cn(
                        "mt-4 text-center font-mono text-xs uppercase tracking-widest transition-opacity duration-300",
                        done ? "text-brand-ink opacity-100" : "text-muted opacity-70",
                    )}
                    aria-live="polite"
                >
                    {done ? tactic.result : `Move ${Math.max(shown, 1)} of ${total}`}
                </p>
            </div>
        </div>
    );
}
