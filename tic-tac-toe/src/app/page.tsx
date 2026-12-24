import Link from "next/link";
import { FlairButton } from "@/components/FlairButton";
import { HeroDemo } from "@/components/HeroDemo";
import { CreatorCard, FaqAccordion, NamesMarquee } from "@/components/home/HomeSections";
import { StrategyBoards } from "@/components/home/StrategyBoards";
import { FAQ, PORTFOLIO_URL } from "@/lib/seo";

const modes = [
    {
        label: "vs AI",
        detail: "Perfect minimax opponent — practice or prove a draw.",
        href: "/play/ai",
    },
    {
        label: "Online",
        detail: "Challenge friends or send an email invite to start a match.",
        href: "/play/online",
    },
    {
        label: "AI channel",
        detail: "Join a shared public table hosted by the arena AI.",
        href: "/play/ai-channel",
    },
] as const;

const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
};

export default function HomePage() {
    return (
        <>
            <section
                className="relative flex min-h-[calc(100vh-4.5rem)] flex-col justify-center py-14 sm:py-16 lg:py-20"
                aria-labelledby="hero-heading"
            >
                <div className="shell">
                    <div className="home-wrap grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,30rem)] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_minmax(24rem,32rem)] xl:gap-12">
                        <div className="hero-copy min-w-0">
                            <div className="inline-flex items-center gap-2.5 rounded-full border border-line bg-elev px-3.5 py-1.5">
                                <span
                                    className="relative flex h-2 w-2"
                                    aria-hidden
                                >
                                    <span className="absolute inline-flex h-full w-full animate-pulse-dot rounded-full bg-signal" />
                                    <span className="relative inline-flex h-2 w-2 rounded-full bg-signal" />
                                </span>
                                <span className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
                                    wpseemol arena · live
                                </span>
                            </div>

                            <h1
                                id="hero-heading"
                                className="mt-6 font-display text-[clamp(2.5rem,6.5vw,4.25rem)] font-extrabold leading-[0.98] tracking-[-0.035em] text-body"
                            >
                                Tic Tac Toe
                                <span className="mt-1 block text-[0.42em] font-semibold tracking-[-0.02em] text-brand-ink sm:mt-1.5">
                                    Play online free — XO game
                                </span>
                            </h1>

                            <p className="mt-5 max-w-xl text-[15px] leading-[1.65] text-muted sm:text-[17px]">
                                A focused board game for quick matches — play
                                the machine, duel a friend, or sit at a shared
                                AI table. One Google login across the wpseemol
                                suite.
                            </p>
                            <p className="mt-3 max-w-xl text-sm text-muted">
                                Free online Tic Tac Toe, no download.{" "}
                                <a
                                    href={PORTFOLIO_URL}
                                    rel="author"
                                    className="text-brand-ink underline-offset-4 hover:underline"
                                >
                                    Created by Seemol Chakroborti
                                </a>
                                .
                            </p>

                            <ul className="mt-8 max-w-xl space-y-0 border-t border-line">
                                {modes.map((m) => (
                                    <li
                                        key={m.href}
                                        className="border-b border-line"
                                    >
                                        <Link
                                            href={m.href}
                                            className="group flex items-baseline justify-between gap-4 py-3.5 transition-colors"
                                        >
                                            <span className="min-w-26 font-mono text-2xs uppercase tracking-[0.14em] text-brand-ink transition-colors group-hover:text-brand-400">
                                                {m.label}
                                            </span>
                                            <span className="flex-1 text-sm leading-snug text-muted transition-colors group-hover:text-body">
                                                {m.detail}
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>

                            <div className="mt-8 flex flex-wrap gap-3">
                                <FlairButton href="/play/ai" variant="primary">
                                    Play vs AI
                                </FlairButton>
                                <FlairButton
                                    href="/play/online"
                                    variant="ghost"
                                >
                                    Play online
                                </FlairButton>
                                <FlairButton
                                    href="/play/ai-channel"
                                    variant="ghost"
                                >
                                    AI channel
                                </FlairButton>
                            </div>
                        </div>

                        <div className="flex min-w-0 justify-center lg:justify-center">
                            <HeroDemo />
                        </div>
                    </div>
                </div>
            </section>

            <NamesMarquee />

            <section className="relative py-14 sm:py-20" aria-labelledby="strategy-heading">
                <div className="shell">
                    <div className="home-wrap">
                        <p className="font-mono text-2xs uppercase tracking-widest text-brand-ink">
                            Strategy · watch it play
                        </p>
                        <h2
                            id="strategy-heading"
                            className="mt-2 max-w-3xl font-display text-3xl font-bold tracking-tight text-body sm:text-4xl"
                        >
                            How to win at tic-tac-toe (and never lose at noughts and crosses)
                        </h2>
                        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted">
                            Three patterns decide almost every game. Pick one and watch
                            the board replay it — then try it against the AI.
                        </p>
                        <div className="mt-10">
                            <StrategyBoards />
                        </div>
                    </div>
                </div>
            </section>

            <section className="relative py-14 sm:py-20" aria-labelledby="faq-heading">
                <div className="shell">
                    <div className="home-wrap">
                        <FaqAccordion />
                    </div>
                </div>
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: JSON.stringify(faqJsonLd),
                    }}
                />
            </section>

            <section className="relative pb-20 pt-6 sm:pb-28" aria-labelledby="creator-heading">
                <div className="shell">
                    <div className="home-wrap">
                        <CreatorCard />
                    </div>
                </div>
            </section>
        </>
    );
}
