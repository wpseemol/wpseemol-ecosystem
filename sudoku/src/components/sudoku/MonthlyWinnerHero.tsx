"use client";

import Link from "next/link";
import { UserAvatar } from "@/components/UserAvatar";
import { avatarSrc, displayName } from "@/lib/auth";
import type {
  ArenaPayload,
  DeclaredAward,
  LeaderboardEntry,
  SudokuDifficulty,
} from "@/lib/api-client";

type Props = {
  arena: ArenaPayload;
  onOpenRules: () => void;
};

const DIFFICULTIES: SudokuDifficulty[] = ["easy", "medium", "hard"];

export function MonthlyWinnerHero({ arena, onOpenRules }: Props) {
  const rewardMode = arena.rewardProgram.currentMode;
  const declaredMonth =
    arena.declaredAwards.find((a) => a.periodType === "month") ?? null;
  const declaredYear =
    arena.declaredAwards.find((a) => a.periodType === "year") ?? null;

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

      <div className="relative grid gap-6 p-5 sm:p-7 xl:grid-cols-[1.08fr_0.92fr] xl:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-2xs tracking-[0.16em] text-brand-ink uppercase">
              Championship Playground · {arena.monthKey}
            </span>
            <span className="rounded-full border border-brand/35 bg-brand/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-brand-ink">
              {rewardMode === "prize_bond"
                ? "Reward: Prize Bond + Winner Ad"
                : rewardMode === "cash_prize"
                  ? "Reward: Cash Prize + Winner Ad"
                  : "Reward: 30-Day Free Winner Ad"}
            </span>
          </div>

          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-body sm:text-4xl">
            Ranked Sudoku Playground
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted sm:text-[15px]">
            Every Easy, Medium, and Hard puzzle is verified on the server. Keep
            under <strong className="font-semibold text-body">3 mistakes</strong>{" "}
            to avoid disqualification, earn Championship points, and claim the
            Monthly or Yearly title.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {DIFFICULTIES.map((d) => (
              <span
                key={d}
                className={`rounded-full px-3 py-1 font-mono text-[10px] font-semibold tracking-widest uppercase ${
                  d === arena.activeDifficulty
                    ? "bg-brand text-white"
                    : "border border-line bg-surface text-muted"
                }`}
              >
                {d === arena.activeDifficulty ? `Featured · ${d}` : d} (
                {arena.puzzleBank[d]})
              </span>
            ))}
            <button
              type="button"
              onClick={onOpenRules}
              className="rounded-full border border-brand/40 bg-brand/10 px-3 py-1 font-mono text-[10px] font-semibold tracking-wider text-brand-ink uppercase transition-colors hover:bg-brand hover:text-white"
            >
              Rules &amp; Disqualification
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <SpotCard
            badge={`${arena.monthKey} Monthly #1`}
            emptyTitle="Month is wide open"
            emptyHint="Finish one clean ranked board to take #1 and win next month's Free Ecosystem Ad."
            leader={arena.monthlyLeader}
            declared={declaredMonth}
          />
          <SpotCard
            badge={`${arena.yearKey} Yearly #1`}
            emptyTitle="Yearly race open"
            emptyHint="Cumulative ranked points across all 12 months decide the Yearly Champion."
            leader={arena.yearlyLeader}
            declared={declaredYear}
          />
        </div>
      </div>
    </section>
  );
}

function SpotCard({
  badge,
  emptyTitle,
  emptyHint,
  leader,
  declared,
}: {
  badge: string;
  emptyTitle: string;
  emptyHint: string;
  leader: LeaderboardEntry | null;
  declared: DeclaredAward | null;
}) {
  const person = leader?.player ?? declared?.winner ?? null;
  const points = leader?.totalPoints ?? declared?.totalPoints ?? 0;
  const solves = leader?.solvesCount ?? declared?.solvesCount ?? 0;
  const label = leader
    ? "Live #1"
    : declared
      ? `Crowned ${declared.periodKey}`
      : null;

  if (!person) {
    return (
      <div className="rounded-xl border border-line bg-surface/90 p-4 backdrop-blur">
        <p className="font-mono text-2xs tracking-[0.12em] text-brand-ink uppercase">
          {badge}
        </p>
        <div className="mt-3 flex items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl border border-dashed border-line bg-elev font-mono text-xs text-muted">
            #1
          </div>
          <div className="min-w-0">
            <p className="font-display text-base font-bold text-body">
              {emptyTitle}
            </p>
            <p className="mt-0.5 text-xs text-muted">{emptyHint}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-surface/90 p-4 backdrop-blur">
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-2xs tracking-[0.12em] text-brand-ink uppercase">
          {badge}
        </p>
        {label ? (
          <span className="rounded-full bg-brand/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-brand-ink">
            {label}
          </span>
        ) : null}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <UserAvatar
          src={avatarSrc(person)}
          name={displayName(person)}
          size={48}
        />
        <div className="min-w-0 flex-1">
          <Link
            href={`/profile/${person.id}`}
            className="block truncate font-display text-base font-bold text-body transition hover:text-brand-ink"
          >
            {displayName(person)}
          </Link>
          <p className="font-mono text-xs text-brand-ink">
            {points.toLocaleString()} pts · {solves} solved
          </p>
        </div>
      </div>
    </div>
  );
}
