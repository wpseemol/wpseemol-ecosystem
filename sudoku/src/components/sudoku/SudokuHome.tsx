import { FlairButton } from "@/components/FlairButton";
import { HowToPlayStory } from "@/components/sudoku/HowToPlayStory";
import { IconShield, IconTrophy, IconWarning, IconBolt } from "@/components/sudoku/icons";
import { CREATOR_NAME, ECOSYSTEM, HIRE_URL, PORTFOLIO_URL } from "@/lib/brand-seo";
import { SUDOKU_FAQ } from "@/lib/seo";

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: SUDOKU_FAQ.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

const FEATURE_ICONS = [IconShield, IconWarning, IconTrophy, IconBolt];

const FEATURES = [
  {
    title: "Server-verified puzzle tables",
    body: "Dedicated Easy, Medium, and Hard PostgreSQL tables — every puzzle passes an exact uniqueness solver check and solutions never touch the browser.",
  },
  {
    title: "3 mistakes = Disqualified",
    body: "Fair-play tournament rules: three wrong placements immediately disqualify the run with zero points, and hints switch the board to unranked practice.",
  },
  {
    title: "Monthly & Yearly Champions",
    body: "Live 1-month and full-year leaderboards rank verified solves, Hard clears, clean-sheet accuracy, and server-timed speed.",
  },
  {
    title: "Winner Ad now · Prize Bond ready",
    body: "Each Monthly Champion unlocks a 30-day Free Winner Ad across Locate, Tic-Tac-Toe, and Social — built on a prize-grade algorithm ready for upcoming Prize Bond & cash seasons.",
  },
];

const STATS = [
  { value: "3", label: "server puzzle tables" },
  { value: "3", label: "mistakes = disqualify" },
  { value: "30d", label: "free Winner Ad slot" },
];

const PREVIEW =
  "530070000600195000098000060800060003400803001700020006060000280000419005000080079";
const PREVIEW_GLOW = new Set([40, 59, 62, 70]);

export function SudokuHome() {
  return (
    <div className="shell flex flex-col gap-8 py-4 sm:gap-16 sm:py-12">
      <section className="relative overflow-hidden rounded-3xl border border-line bg-elev">
        <div aria-hidden className="sd-grid-bg pointer-events-none absolute inset-0" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              "radial-gradient(ellipse 70% 80% at 15% 20%, color-mix(in srgb, var(--brand-500) 22%, transparent), transparent 60%), radial-gradient(ellipse 50% 60% at 90% 80%, color-mix(in srgb, var(--brand-700) 18%, transparent), transparent 55%)",
          }}
        />
        <div className="relative grid gap-8 p-5 sm:gap-10 sm:p-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-14 lg:p-14">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 font-mono text-2xs tracking-widest text-brand-ink uppercase">
              <IconShield className="size-3.5" />
              Server-Verified Sudoku Championship
            </p>
            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-body sm:text-5xl lg:text-6xl">
              Play. Qualify.
              <br />
              <span className="text-brand-ink">Win the Month &amp; Year.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base text-muted sm:text-lg">
              Every Easy, Medium, and Hard board is algorithm-verified and scored
              on the server. Avoid the 3-mistake disqualification, claim permanent
              first-solver credit, and top the Monthly or Yearly Playground to run
              your own Free Winner Ad across our ecosystem.
            </p>
            <p className="mt-3 max-w-xl text-sm text-muted">
              A free online Sudoku Championship by{" "}
              <a
                href={PORTFOLIO_URL}
                rel="author"
                className="text-brand-ink underline-offset-4 hover:underline"
              >
                {CREATOR_NAME} (wpseemol)
              </a>
              .
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <FlairButton href="/play" variant="primary">
                Enter Playground
              </FlairButton>
              <FlairButton href="#how-to-play" variant="stroke">
                How to play
              </FlairButton>
            </div>
            <dl className="mt-9 grid max-w-lg grid-cols-3 gap-4 border-t border-line pt-6">
              {STATS.map((s) => (
                <div key={s.label}>
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="font-display text-3xl font-extrabold text-body">
                    {s.value}
                  </dd>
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
                    } ${PREVIEW_GLOW.has(i) ? "sd-glow bg-brand-500/10" : ""}`}
                    style={
                      PREVIEW_GLOW.has(i)
                        ? { animationDelay: `${(i % 4) * 600}ms` }
                        : undefined
                    }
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
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-2xs tracking-widest text-brand-ink uppercase">
              Fair-Play Architecture
            </p>
            <h2
              id="features-title"
              className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-body sm:text-4xl"
            >
              Built for real competition &amp; rewards
            </h2>
          </div>
          <FlairButton href="/play" variant="ghost" className="px-5! py-2.5! text-sm!">
            View live leaderboard →
          </FlairButton>
        </div>

        <ul className="mt-6 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {FEATURES.map((f, i) => {
            const Icon = FEATURE_ICONS[i]!;
            return (
              <li
                key={f.title}
                className="group relative flex gap-4 overflow-hidden rounded-2xl border border-line bg-elev p-4 transition-colors hover:border-brand/40 sm:block sm:p-6"
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute -top-12 -right-12 size-32 rounded-full bg-brand/10 opacity-0 blur-2xl transition-opacity group-hover:opacity-100"
                />
                <span className="relative grid size-11 shrink-0 place-items-center rounded-xl border border-brand/25 bg-brand/10 text-brand-ink transition-colors group-hover:bg-brand group-hover:text-white">
                  <Icon className="size-5.5" />
                </span>
                <div className="relative min-w-0">
                  <h3 className="font-display text-base font-bold text-body sm:mt-4 sm:text-lg">
                    {f.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted sm:mt-1.5">{f.body}</p>
                </div>
              </li>
            );
          })}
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
          Step into this month&apos;s Sudoku Playground
        </h2>
        <p className="relative mx-auto mt-3 max-w-lg text-sm text-white/85 sm:text-base">
          Sign in with your shared wpseemol Google account, keep under 3 mistakes,
          and climb the Monthly &amp; Yearly Championship table.
        </p>
        <div className="relative mt-7 flex justify-center">
          <FlairButton href="/play" variant="solid">
            Play Sudoku now
          </FlairButton>
        </div>
      </section>
    </div>
  );
}
