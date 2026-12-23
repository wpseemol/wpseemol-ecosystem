import Link from "next/link";
import { BrandAdSlot } from "@/components/BrandAdSlot";
import { SiteHeader } from "@/components/SiteHeader";

const FEATURES = [
  {
    title: "Three mistakes, then it's over",
    body: "Every wrong number counts. Make three and the run is destroyed, so think before you place.",
  },
  {
    title: "Difficulty climbs as you win",
    body: "Solve a puzzle and the next one gets harder: Easy → Medium → Hard.",
  },
  {
    title: "First-solver credit",
    body: "Be the first to solve a puzzle pattern and it's credited to your profile for good.",
  },
  {
    title: "Monthly winner",
    body: "The top verified solver each month gets featured on the Sudoku home with their avatar.",
  },
];

const RULES = [
  "Fill every row, column and 3×3 box with the digits 1–9, each used once.",
  "Tap a cell, then a number. Use the keyboard (1–9, arrows, Backspace) on desktop.",
  "Turn on Notes (or press N) to pencil in candidates without risking a mistake.",
  "Stuck? A hint fills the selected cell for you.",
];

const PREVIEW = "530070000600195000098000060800060003400803001700020006060000280000419005000080079";

export function SudokuHome() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <SiteHeader />

      <section className="relative overflow-hidden rounded-2xl border border-line bg-elev">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              "radial-gradient(ellipse 70% 80% at 15% 20%, color-mix(in srgb, var(--brand-500) 22%, transparent), transparent 60%), radial-gradient(ellipse 50% 60% at 90% 80%, color-mix(in srgb, var(--brand-700) 18%, transparent), transparent 55%)",
          }}
        />
        <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <p className="font-mono text-2xs tracking-[0.16em] text-brand-ink uppercase">
              Free online Sudoku
            </p>
            <h1 className="mt-2 font-display text-4xl font-extrabold tracking-[-0.03em] text-body sm:text-5xl">
              Play. Solve. Claim patterns.
            </h1>
            <p className="mt-3 max-w-md text-sm text-muted sm:text-base">
              Classic 9×9 Sudoku with real stakes: a three-mistake limit,
              puzzles that get harder as you win, and permanent credit for
              being the first to crack a pattern.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/play"
                className="rounded-full bg-brand px-7 py-3 text-sm font-semibold text-white hover:bg-brand-600"
              >
                Get started
              </Link>
              <a
                href="#how-to-play"
                className="rounded-full border border-line px-6 py-3 text-sm font-semibold text-muted hover:border-brand hover:text-brand-ink"
              >
                How to play
              </a>
            </div>
          </div>

          <div
            aria-hidden
            className="mx-auto grid aspect-square w-full max-w-[300px] grid-cols-9 overflow-hidden rounded-xl border-2 border-body/70 bg-surface"
          >
            {PREVIEW.split("").map((d, i) => {
              const r = Math.floor(i / 9);
              const c = i % 9;
              return (
                <div
                  key={i}
                  className={`grid place-items-center font-mono text-xs font-semibold text-body sm:text-sm ${
                    c % 3 === 2 && c < 8 ? "border-r-2 border-r-body/70" : "border-r border-r-line"
                  } ${r % 3 === 2 && r < 8 ? "border-b-2 border-b-body/70" : "border-b border-b-line"}`}
                >
                  {d === "0" ? "" : d}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section aria-label="Features">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <li key={f.title} className="rounded-2xl border border-line bg-elev p-5">
              <h2 className="font-display text-lg font-bold text-body">{f.title}</h2>
              <p className="mt-1.5 text-sm text-muted">{f.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section
        id="how-to-play"
        className="scroll-mt-6 rounded-2xl border border-line bg-elev p-5 sm:p-7"
      >
        <h2 className="font-display text-2xl font-bold text-body">How to play</h2>
        <ol className="mt-4 space-y-3">
          {RULES.map((rule, i) => (
            <li key={rule} className="flex gap-3 text-sm text-muted sm:text-[15px]">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand/15 font-mono text-[11px] font-semibold text-brand-ink">
                {i + 1}
              </span>
              {rule}
            </li>
          ))}
        </ol>
        <Link
          href="/play"
          className="mt-6 inline-flex rounded-full bg-brand px-7 py-3 text-sm font-semibold text-white hover:bg-brand-600"
        >
          Get started
        </Link>
      </section>

      <BrandAdSlot format="banner" allowEmpty />
    </div>
  );
}
