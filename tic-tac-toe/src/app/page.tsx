import { FlairButton } from "@/components/FlairButton";
import { HeroDemo } from "@/components/HeroDemo";

export default function HomePage() {
  return (
    <section className="relative mx-auto flex min-h-[calc(100vh-4.5rem)] w-full max-w-6xl flex-col justify-center gap-12 px-4 py-14 sm:px-6 lg:flex-row lg:items-center lg:gap-16 lg:py-16 xl:px-10">
      <div className="hero-copy max-w-xl shrink-0 lg:w-[46%]">
        <p className="font-mono text-2xs uppercase tracking-[0.2em] text-muted">
          wpseemol arena
        </p>
        <h1 className="mt-4 font-display text-[clamp(2.75rem,8vw,5.5rem)] font-extrabold leading-[0.92] tracking-[-0.03em] text-body">
          TIC-
          <br />
          TAC-
          <br />
          <span className="grad-text">TOE</span>
        </h1>
        <p className="mt-6 max-w-md text-[15px] leading-relaxed text-muted sm:text-base">
          A focused multiplayer arena — challenge AI, invite friends, or join a
          shared channel. One Google login across the wpseemol suite.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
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
      </div>

      <div className="flex flex-1 justify-center lg:justify-end">
        <HeroDemo />
      </div>
    </section>
  );
}
