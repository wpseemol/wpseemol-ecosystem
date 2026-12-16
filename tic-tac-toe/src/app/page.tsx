import Link from "next/link";

export default function HomePage() {
  return (
    <section className="relative mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl flex-col justify-center px-4 py-16 sm:px-6">
      <p className="mb-3 font-mono text-xs uppercase tracking-[0.35em] text-teal">
        wpseemol arena
      </p>
      <h1 className="font-display text-5xl font-extrabold leading-[0.95] tracking-tight text-fog sm:text-7xl md:text-8xl">
        TIC-
        <br />
        TAC-
        <br />
        <span className="text-lime">TOE</span>
      </h1>
      <p className="mt-6 max-w-md text-base text-mute sm:text-lg">
        Challenge the machine, duel a friend, or drop into the AI channel. One
        Google login across wpseemol tools.
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href="/play/ai"
          className="rounded-full bg-lime px-6 py-3 text-sm font-semibold text-ink transition hover:bg-lime-dim"
        >
          Play vs AI
        </Link>
        <Link
          href="/play/online"
          className="rounded-full border border-line px-6 py-3 text-sm font-semibold text-fog transition hover:border-teal hover:text-teal"
        >
          Play online
        </Link>
        <Link
          href="/play/ai-channel"
          className="rounded-full border border-line px-6 py-3 text-sm font-semibold text-fog transition hover:border-lime hover:text-lime"
        >
          AI channel
        </Link>
      </div>
    </section>
  );
}
