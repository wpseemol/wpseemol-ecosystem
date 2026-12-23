import Link from "next/link";
import { HowToPlayStory } from "@/components/sudoku/HowToPlayStory";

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

const STATS = [
  { value: "3", label: "mistakes allowed" },
  { value: "3", label: "difficulty levels" },
  { value: "1", label: "winner each month" },
];

const PREVIEW = "530070000600195000098000060800060003400803001700020006060000280000419005000080079";
const PREVIEW_GLOW = new Set([40, 59, 62, 70]);

export function SudokuHome() {
  return (
    <div className="shell flex flex-col gap-16 py-8 sm:gap-24 sm:py-12">
      <section className="relative overflow-hidden rounded-3xl border border-line bg-elev">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              "radial-gradient(ellipse 70% 80% at 15% 20%, color-mix(in srgb, var(--brand-500) 22%, transparent), transparent 60%), radial-gradient(ellipse 50% 60% at 90% 80%, color-mix(in srgb, var(--brand-700) 18%, transparent), transparent 55%)",
          }}
        />
        <div className="relative grid gap-10 p-6 sm:p-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-16 lg:p-14">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 font-mono text-2xs tracking-widest text-brand-ink uppercase">
              <span className="size-1.5 rounded-full bg-brand" />
              Free online Sudoku
            </p>
            <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight text-body sm:text-5xl lg:text-6xl">
              Play. Solve.
              <br />
              <span className="text-brand-ink">Claim patterns.</span>
            </h1>
            <p className="mt-4 max-w-lg text-base text-muted sm:text-lg">
              Classic 9×9 Sudoku with real stakes: a three-mistake limit,
              puzzles that get harder as you win, and permanent credit for
              being the first to crack a pattern.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/play"
                className="rounded-full bg-brand px-7 py-3 text-sm font-semibold text-white shadow-lg shadow-brand/30 hover:bg-brand-600"
              >
                Get started
              </Link>
              <a
                href="#how-to-play"
                className="rounded-full border border-line bg-elev px-6 py-3 text-sm font-semibold text-body hover:border-brand hover:text-brand-ink"
              >
                How to play
              </a>
            </div>
            <dl className="mt-9 grid max-w-md grid-cols-3 gap-4 border-t border-line pt-6">
              {STATS.map((s) => (
                <div key={s.label}>
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="font-display text-3xl font-extrabold text-body">{s.value}</dd>
                  <dd className="mt-0.5 text-xs text-muted">{s.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div aria-hidden className="relative mx-auto w-full max-w-sm lg:max-w-md">
            <div className="absolute -inset-6 rounded-4xl bg-brand/20 blur-3xl" />
            <div className="relative grid aspect-square w-full grid-cols-9 overflow-hidden rounded-2xl border-2 border-body/60 bg-surface shadow-2xl shadow-black/30">
              {PREVIEW.split("").map((d, i) => {
                const r = Math.floor(i / 9);
                const c = i % 9;
                return (
                  <div
                    key={i}
                    className={`grid place-items-center font-mono text-sm font-semibold text-body sm:text-base ${
                      c === 2 || c === 5 ? "border-r-2 border-r-body/60" : c < 8 ? "border-r border-r-line" : ""
                    } ${r === 2 || r === 5 ? "border-b-2 border-b-body/60" : r < 8 ? "border-b border-b-line" : ""} ${
                      PREVIEW_GLOW.has(i) ? "sd-glow bg-brand-500/10" : ""
                    }`}
                    style={PREVIEW_GLOW.has(i) ? { animationDelay: `${(i % 4) * 600}ms` } : undefined}
                  >
                    {d === "0" ? "" : d}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <HowToPlayStory />

      <section aria-labelledby="features-title">
        <h2
          id="features-title"
          className="font-display text-3xl font-extrabold tracking-tight text-body sm:text-4xl"
        >
          Why play here
        </h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <li
              key={f.title}
              className="rounded-2xl border border-line bg-elev p-6 transition-colors hover:border-brand/40"
            >
              <span className="grid size-9 place-items-center rounded-xl bg-brand/15 font-mono text-sm font-bold text-brand-ink">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-4 font-display text-lg font-bold text-body">{f.title}</h3>
              <p className="mt-1.5 text-sm text-muted">{f.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="relative overflow-hidden rounded-3xl bg-brand px-6 py-12 text-center sm:px-12 sm:py-16">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "radial-gradient(ellipse 60% 80% at 50% 0%, rgb(255 255 255 / 0.35), transparent 60%)",
          }}
        />
        <h2 className="relative font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Ready for your first puzzle?
        </h2>
        <p className="relative mx-auto mt-3 max-w-md text-sm text-white/85 sm:text-base">
          No sign-up needed. Start on Easy and see how far you climb this month.
        </p>
        <Link
          href="/play"
          className="relative mt-7 inline-flex rounded-full bg-white px-8 py-3 text-sm font-semibold text-brand-700 hover:bg-brand-50"
        >
          Play Sudoku now
        </Link>
      </section>
    </div>
  );
}
