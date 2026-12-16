"use client";

import Link from "next/link";
import type { HomePayload } from "@/lib/api-client";
import type { Difficulty } from "@/lib/sudoku/types";

type Props = {
  monthKey: string;
  activeDifficulty: Difficulty;
  priorityOrder: Difficulty[];
  winner: HomePayload["monthlyWinner"];
};

export function MonthlyWinnerHero({
  monthKey,
  activeDifficulty,
  priorityOrder,
  winner,
}: Props) {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-line bg-elev">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(ellipse 70% 80% at 15% 20%, color-mix(in srgb, var(--brand-500) 22%, transparent), transparent 60%), radial-gradient(ellipse 50% 60% at 90% 80%, color-mix(in srgb, var(--brand-700) 18%, transparent), transparent 55%)",
        }}
      />

      <div className="relative grid gap-6 p-5 sm:p-7 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        <div>
          <p className="font-mono text-2xs tracking-[0.16em] text-brand-ink uppercase">
            Sudoku · {monthKey}
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.03em] text-body sm:text-4xl">
            Play. Solve. Claim patterns.
          </h1>
          <p className="mt-2 max-w-md text-sm text-muted sm:text-[15px]">
            Three mistakes ends the run. Solve to climb Easy → Medium → Hard.
            First solver of each pattern gets permanent profile credit.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {priorityOrder.map((d) => (
              <span
                key={d}
                className={`rounded-full px-3 py-1 font-mono text-[10px] font-semibold tracking-[0.1em] uppercase ${
                  d === activeDifficulty
                    ? "bg-brand text-white"
                    : "border border-line bg-surface text-muted"
                }`}
              >
                {d === activeDifficulty ? `Featured · ${d}` : d}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-line bg-surface/90 p-4 backdrop-blur sm:p-5">
          <p className="font-mono text-2xs tracking-[0.14em] text-muted uppercase">
            Monthly Winner
          </p>
          {winner ? (
            <div className="mt-3 flex items-center gap-4">
              <Avatar name={winner.displayName} src={winner.avatarUrl} />
              <div className="min-w-0 flex-1">
                <Link
                  href={`/profile/${winner.id}`}
                  className="block truncate font-display text-xl font-bold text-body transition hover:text-brand-ink"
                >
                  {winner.displayName}
                </Link>
                {winner.username ? (
                  <p className="font-mono text-xs text-muted">@{winner.username}</p>
                ) : null}
                <p className="mt-1 text-xs text-brand-ink">
                  {winner.pointsHint ?? "Top verified solver this month"}
                </p>
                <span className="mt-2 inline-flex rounded-full bg-brand/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.12em] text-brand-ink uppercase">
                  {monthKey} champion
                </span>
              </div>
            </div>
          ) : (
            <div className="mt-3 flex items-center gap-4">
              <div className="grid h-16 w-16 place-items-center rounded-2xl border border-dashed border-line bg-elev font-mono text-xs text-muted">
                TBD
              </div>
              <div>
                <p className="font-display text-lg font-bold text-body">
                  No winner yet
                </p>
                <p className="mt-1 text-sm text-muted">
                  Be the first verified solver this month — your avatar lands
                  here.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Avatar({ name, src }: { name: string; src: string | null }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={src}
        alt=""
        className="h-16 w-16 rounded-2xl border border-line object-cover"
      />
    );
  }
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div className="grid h-16 w-16 place-items-center rounded-2xl bg-brand font-display text-lg font-bold text-white">
      {initials || "?"}
    </div>
  );
}
