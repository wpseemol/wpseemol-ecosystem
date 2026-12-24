import { FlairButton } from "@/components/FlairButton";
import { CREATOR_NAME, ECOSYSTEM, HIRE_URL, PORTFOLIO_URL } from "@/lib/brand-seo";
import { FAQ } from "@/lib/seo";

/** What the game is called around the world — one board, every name. */
const NAMES = [
    { name: "Tic-tac-toe", where: "United States" },
    { name: "Noughts and crosses", where: "United Kingdom" },
    { name: "Xs and Os", where: "Ireland" },
    { name: "Noughts & crosses", where: "Australia" },
    { name: "Tick-tack-toe", where: "Canada" },
    { name: "OXO", where: "New Zealand" },
    { name: "Kata-kuti", where: "Bangladesh" },
    { name: "Morpion", where: "France" },
    { name: "Tres en raya", where: "Spain" },
    { name: "Drei gewinnt", where: "Germany" },
    { name: "Filetto", where: "Italy" },
    { name: "Boter, kaas en eieren", where: "Netherlands" },
];

function MarqueeRow({ reverse = false }: { reverse?: boolean }) {
    const items = reverse ? [...NAMES].reverse() : NAMES;
    return (
        <div className="home-marquee-row" data-reverse={reverse || undefined}>
            {[0, 1].map((copy) => (
                <ul
                    key={copy}
                    className="home-marquee-track"
                    aria-hidden={copy === 1 || reverse || undefined}
                >
                    {items.map((n) => (
                        <li
                            key={n.name + n.where}
                            className="flex shrink-0 items-center gap-3 rounded-full border border-line bg-elev/70 py-2 pl-2 pr-5 backdrop-blur"
                        >
                            <span className="grid size-7 place-items-center rounded-full bg-surface font-display text-sm font-extrabold">
                                <span className={reverse ? "text-brand-400" : "text-brand-ink"}>
                                    {reverse ? "O" : "X"}
                                </span>
                            </span>
                            <span className="whitespace-nowrap font-display text-sm font-semibold text-body sm:text-base">
                                {n.name}
                            </span>
                            <span className="whitespace-nowrap font-mono text-2xs uppercase tracking-widest text-muted">
                                {n.where}
                            </span>
                        </li>
                    ))}
                </ul>
            ))}
        </div>
    );
}

export function NamesMarquee() {
    return (
        <section aria-labelledby="names-heading" className="relative overflow-hidden py-10 sm:py-14">
            <div className="shell">
                <div className="home-wrap">
                    <p className="font-mono text-2xs uppercase tracking-widest text-brand-ink">
                        One board · every name
                    </p>
                    <h2
                        id="names-heading"
                        className="mt-2 max-w-2xl font-display text-2xl font-bold tracking-tight text-body sm:text-3xl"
                    >
                        Tic-tac-toe, noughts and crosses, Xs and Os — play it free
                        wherever you are.
                    </h2>
                </div>
            </div>
            <div className="home-marquee mt-8 grid gap-3">
                <MarqueeRow />
                <MarqueeRow reverse />
            </div>
        </section>
    );
}

export function FaqAccordion() {
    return (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-14">
            <div className="lg:sticky lg:top-24 lg:self-start">
                <p className="font-mono text-2xs uppercase tracking-widest text-brand-ink">
                    FAQ
                </p>
                <h2
                    id="faq-heading"
                    className="mt-2 font-display text-3xl font-bold tracking-tight text-body sm:text-4xl"
                >
                    About this tic-tac-toe game
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-muted">
                    Rules, the unbeatable AI, playing friends online, and who
                    built it. Tap a question to open it.
                </p>
                <div className="faq-orbit mt-8 hidden lg:block" aria-hidden>
                    <span className="faq-orbit-ring" />
                    <span className="faq-orbit-x font-display">X</span>
                    <span className="faq-orbit-o font-display">O</span>
                </div>
            </div>

            <div className="grid gap-3">
                {FAQ.map((f, i) => (
                    <details
                        key={f.q}
                        name="ttt-faq"
                        open={i === 0}
                        className="faq-item group rounded-card border border-line bg-elev/60 transition-colors open:border-brand-400/50 open:bg-elev hover:border-brand-400/30"
                    >
                        <summary className="flex cursor-pointer list-none items-center gap-4 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
                            <span className="font-mono text-xs text-muted group-open:text-brand-ink">
                                {String(i + 1).padStart(2, "0")}
                            </span>
                            <span className="flex-1 font-display text-base font-semibold text-body sm:text-lg">
                                {f.q}
                            </span>
                            <span
                                className="relative grid size-8 shrink-0 place-items-center rounded-full border border-line transition-all duration-300 group-open:rotate-45 group-open:border-brand-400 group-open:bg-brand-500 group-open:text-white"
                                aria-hidden
                            >
                                <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                                    <path d="M8 3v10M3 8h10" />
                                </svg>
                            </span>
                        </summary>
                        <p className="faq-answer px-4 pb-5 pl-13 text-sm leading-relaxed text-muted sm:px-5 sm:pl-14 sm:text-[15px]">
                            {f.a}
                        </p>
                    </details>
                ))}
            </div>
        </div>
    );
}

export function CreatorCard() {
    const others = ECOSYSTEM.filter((a) => a.id !== "tictactoe" && a.id !== "wpseemol");
    return (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <div className="creator-card relative rounded-[1.4rem] p-px">
                <div className="relative h-full overflow-hidden rounded-[calc(1.4rem-1px)] bg-elev p-6 sm:p-8">
                    <div className="creator-glow" aria-hidden />
                    <div className="relative flex items-center gap-4">
                        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#07090f] font-mono text-xl font-bold text-brand-300 ring-1 ring-white/10">
                            &gt;<span className="creator-caret">_</span>
                        </span>
                        <div>
                            <p className="font-mono text-2xs uppercase tracking-widest text-brand-ink">
                                Built by
                            </p>
                            <h2 id="creator-heading" className="font-display text-2xl font-bold tracking-tight text-body sm:text-3xl">
                                {CREATOR_NAME}
                            </h2>
                            <p className="text-sm text-muted">WPSeemol · full stack web developer</p>
                        </div>
                    </div>
                    <p className="relative mt-6 text-[15px] leading-relaxed text-muted">
                        I design and build fast, SEO-ready web apps — this game&apos;s
                        real-time multiplayer, AI and Google login included. I work
                        remotely with startups and businesses in the{" "}
                        <strong className="font-semibold text-body">US, UK, Canada, Australia and Europe</strong>{" "}
                        on MVPs, SaaS dashboards, business sites and Shopify stores.
                    </p>
                    <ul className="relative mt-5 flex flex-wrap gap-2" aria-label="Tech stack">
                        {["Next.js", "React", "TypeScript", "Node.js", "Laravel", "Shopify", "PostgreSQL"].map((t) => (
                            <li key={t} className="rounded-full border border-line bg-surface px-3 py-1 font-mono text-2xs text-body">
                                {t}
                            </li>
                        ))}
                    </ul>
                    <div className="relative mt-7 flex flex-wrap gap-3">
                        <FlairButton href={HIRE_URL} variant="primary">
                            Hire Seemol
                        </FlairButton>
                        <FlairButton href={PORTFOLIO_URL} variant="ghost" rel="author">
                            View portfolio
                        </FlairButton>
                    </div>
                </div>
            </div>

            <div className="grid min-w-0 grid-cols-1 content-start gap-3">
                <p className="font-mono text-2xs uppercase tracking-widest text-muted">
                    More free tools by WPSeemol
                </p>
                {others.map((a, i) => (
                    <a
                        key={a.id}
                        href={a.url}
                        className="creator-app group flex items-center gap-4 rounded-card border border-line bg-elev/60 p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-400/50 hover:bg-elev"
                        style={{ animationDelay: `${i * 0.6}s` }}
                    >
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface font-display text-sm font-extrabold text-brand-ink transition-colors group-hover:border-brand-400 group-hover:bg-brand-500 group-hover:text-white">
                            {a.name.slice(0, 1)}
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="block font-display font-semibold text-body">{a.linkText}</span>
                            <span className="block truncate text-sm text-muted">{a.about}</span>
                        </span>
                        <svg viewBox="0 0 16 16" className="size-4 shrink-0 text-muted transition-transform duration-300 group-hover:translate-x-1 group-hover:text-brand-ink" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                            <path d="M3 8h10M9 4l4 4-4 4" />
                        </svg>
                    </a>
                ))}
            </div>
        </div>
    );
}
