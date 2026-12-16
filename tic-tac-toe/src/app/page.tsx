import { FlairButton } from "@/components/FlairButton";

export default function HomePage() {
  return (
    <section className="relative mx-auto flex min-h-[calc(100vh-4.5rem)] max-w-5xl flex-col justify-center px-4 py-16 sm:px-6">
      <p className="mb-3 font-mono text-2xs uppercase tracking-[0.18em] text-muted">
        wpseemol arena
      </p>
      <h1 className="font-display text-5xl font-extrabold leading-[0.95] tracking-tight text-body sm:text-7xl md:text-8xl">
        TIC-
        <br />
        TAC-
        <br />
        <span className="grad-text">TOE</span>
      </h1>
      <p className="mt-6 max-w-md text-base text-muted sm:text-lg">
        Challenge the machine, duel a friend, or drop into the AI channel. One
        Google login across wpseemol tools.
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <FlairButton href="/play/ai" variant="primary">
          Play vs AI
        </FlairButton>
        <FlairButton href="/play/online" variant="ghost">
          Play online
        </FlairButton>
        <FlairButton href="/play/ai-channel" variant="ghost">
          AI channel
        </FlairButton>
      </div>
    </section>
  );
}
