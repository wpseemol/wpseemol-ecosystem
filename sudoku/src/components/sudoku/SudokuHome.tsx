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

      <section aria-labelledby="creator-heading" className="border-t border-line pt-8 sm:pt-12">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="relative overflow-hidden rounded-3xl border border-line bg-elev p-6 sm:p-8">
            <div className="relative flex items-center gap-4">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#07090f] font-mono text-xl font-bold text-brand-300 ring-1 ring-white/10">
                &gt;_
              </span>
              <div>
                <p className="font-mono text-2xs tracking-widest text-brand-ink uppercase">
                  Built by
                </p>
                <h2
                  id="creator-heading"
                  className="font-display text-2xl font-bold tracking-tight text-body sm:text-3xl"
                >
                  {CREATOR_NAME}
                </h2>
                <p className="text-sm text-muted">
                  wpseemol · full-stack web developer
                </p>
              </div>
            </div>
            <p className="mt-5 text-[15px] leading-relaxed text-muted">
              I design and build fast, SEO-ready web apps — including this
              server-verified Sudoku Championship, real-time multiplayer games,
              and shared Google sign-in. I work remotely with startups and
              businesses in the{" "}
              <strong className="font-semibold text-body">
                US, UK, Canada, Australia and Europe
              </strong>{" "}
              on MVPs, SaaS dashboards, business sites and Shopify stores.
            </p>
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Tech stack">
              {[
                "Next.js",
                "React",
                "TypeScript",
                "Node.js",
                "Laravel",
                "Shopify",
                "PostgreSQL",
              ].map((t) => (
                <li
                  key={t}
                  className="rounded-full border border-line bg-surface px-3 py-1 font-mono text-2xs text-body"
                >
                  {t}
                </li>
              ))}
            </ul>
            <div className="mt-7 flex flex-wrap gap-3">
              <FlairButton href={HIRE_URL} variant="primary">
                Hire Seemol
              </FlairButton>
              <FlairButton href={PORTFOLIO_URL} variant="ghost" rel="author">
                View portfolio
              </FlairButton>
            </div>
          </div>

          <div className="grid min-w-0 grid-cols-1 content-start gap-3">
            <p className="font-mono text-2xs tracking-widest text-muted uppercase">
              More free tools by wpseemol
            </p>
            {ECOSYSTEM.filter(
              (a) => a.id !== "sudoku" && a.id !== "wpseemol",
            ).map((a) => (
              <a
                key={a.id}
                href={a.url}
                className="group flex items-center gap-4 rounded-2xl border border-line bg-elev/70 p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-brand/50 hover:bg-elev"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface font-display text-sm font-extrabold text-brand-ink transition-colors group-hover:border-brand group-hover:bg-brand group-hover:text-white">
                  {a.name.slice(0, 1)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display font-semibold text-body">
                    {a.name}
                  </span>
                  <span className="block truncate text-sm text-muted">
                    {a.about}
                  </span>
                </span>
                <svg
                  viewBox="0 0 16 16"
                  className="size-4 shrink-0 text-muted transition-transform duration-300 group-hover:translate-x-1 group-hover:text-brand-ink"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden
                >
                  <path d="M3 8h10M9 4l4 4-4 4" />
                </svg>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="faq-heading" className="border-t border-line pt-8 pb-4 sm:pt-12">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-14">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <p className="font-mono text-2xs tracking-widest text-brand-ink uppercase">
              FAQ
            </p>
            <h2
              id="faq-heading"
              className="mt-2 font-display text-3xl font-bold tracking-tight text-body sm:text-4xl"
            >
              About Sudoku Championship
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted">
              How Sudoku rules work, the 3-mistake tournament limit, Monthly &amp;
              Yearly Champion rewards, and who built it.
            </p>
          </div>

          <div className="grid gap-3">
            {SUDOKU_FAQ.map((f, i) => (
              <details
                key={f.q}
                name="sudoku-faq"
                open={i === 0}
                className="group rounded-2xl border border-line bg-elev/70 transition-colors open:border-brand/50 open:bg-elev hover:border-brand/30"
              >
                <summary className="flex cursor-pointer list-none items-center gap-4 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
                  <span className="font-mono text-xs text-muted group-open:text-brand-ink">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="flex-1 font-display text-base font-semibold text-body sm:text-lg">
                    {f.q}
                  </span>
                  <span
                    className="relative grid size-8 shrink-0 place-items-center rounded-full border border-line transition-all duration-300 group-open:rotate-45 group-open:border-brand group-open:bg-brand group-open:text-white"
                    aria-hidden
                  >
                    <svg
                      viewBox="0 0 16 16"
                      className="size-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    >
                      <path d="M8 3v10M3 8h10" />
                    </svg>
                  </span>
                </summary>
                <p className="px-4 pb-5 pl-13 text-sm leading-relaxed text-muted sm:px-5 sm:pl-14 sm:text-[15px]">
                  {f.a}
                </p>
              </details>
            ))}
          </div>
        </div>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      </section>
    </div>
  );
}
