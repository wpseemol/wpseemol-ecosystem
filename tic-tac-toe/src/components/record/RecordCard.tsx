import type { ReactNode } from "react";
import { UserAvatar } from "@/components/UserAvatar";
import { ownerName, type Bucket, type Outcome, type PlayerRecord } from "@/lib/record";
import { playerAvatarSrc, type GamePlayer } from "@/lib/ttt";
import { cn } from "@/lib/utils";

const R = 52;
const C = 2 * Math.PI * R;

/** Win / draw / loss ring with the win rate in the middle (pure SVG, draws itself in CSS). */
function Ring({ b }: { b: Bucket }) {
  const total = Math.max(1, b.played);
  const parts = [
    { v: b.wins, cls: "stroke-signal" },
    { v: b.draws, cls: "stroke-brand-300" },
    { v: b.losses, cls: "stroke-danger" },
  ];
  let offset = 0;
  return (
    <div className="relative size-36 shrink-0">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={R} fill="none" strokeWidth="12" className="stroke-line" />
        {parts.map((p, i) => {
          const len = (p.v / total) * C;
          const el = (
            <circle
              key={i}
              cx="60"
              cy="60"
              r={R}
              fill="none"
              strokeWidth="12"
              strokeLinecap={len > 6 ? "round" : "butt"}
              className={cn("record-ring", p.cls)}
              strokeDasharray={`${Math.max(0, len - (len > 6 ? 4 : 0))} ${C}`}
              strokeDashoffset={-offset}
              style={{ animationDelay: `${i * 140}ms` }}
            />
          );
          offset += len;
          return p.v ? el : null;
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="font-display text-3xl font-extrabold leading-none">{b.winRate}%</p>
          <p className="mt-1 font-mono text-2xs uppercase tracking-widest text-muted">win rate</p>
        </div>
      </div>
    </div>
  );
}

function Bar({ label, b }: { label: string; b: Bucket }) {
  const total = Math.max(1, b.played);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold">{label}</span>
        <span className="font-mono text-xs text-muted">
          {b.played ? `${b.wins}W · ${b.draws}D · ${b.losses}L` : "Not played"}
        </span>
      </div>
      <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-surface" aria-hidden>
        <span className="record-bar bg-signal" style={{ width: `${(b.wins / total) * 100}%` }} />
        <span className="record-bar bg-brand-300" style={{ width: `${(b.draws / total) * 100}%`, animationDelay: "120ms" }} />
        <span className="record-bar bg-danger" style={{ width: `${(b.losses / total) * 100}%`, animationDelay: "240ms" }} />
      </div>
    </div>
  );
}

function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "gold" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold",
        tone === "neutral" && "border-line bg-surface text-body",
        tone === "good" && "border-signal/40 bg-signal/10 text-signal",
        tone === "gold" && "border-amber-400/50 bg-amber-400/10 text-amber-600 dark:text-amber-300",
      )}
    >
      {children}
    </span>
  );
}

const DOT: Record<Outcome, string> = { win: "bg-signal", draw: "bg-brand-300", loss: "bg-danger" };
const STREAK: Record<Outcome, string> = { win: "win", draw: "draw", loss: "loss" };

/** Shareable career card: totals, per-difficulty bars, streaks, last 10 results. */
export function RecordCard({
  record,
  owner,
  className,
  actions,
}: {
  record: PlayerRecord;
  owner?: GamePlayer | null;
  className?: string;
  actions?: ReactNode;
}) {
  const o = record.overall;
  const streak = record.currentStreak;
  return (
    <article className={cn("share-card relative overflow-hidden rounded-3xl border border-line bg-elev p-5 sm:p-7", className)} data-outcome="record">
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {owner !== undefined ? <UserAvatar src={playerAvatarSrc(owner)} name={ownerName(owner)} size={40} /> : null}
          <div className="min-w-0">
            {owner !== undefined ? <p className="truncate font-semibold">{ownerName(owner)}</p> : null}
            <p className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">Tic-Tac-Toe record</p>
          </div>
        </div>
        {actions}
      </div>

      <div className="relative mt-6 grid items-center gap-6 sm:grid-cols-[auto_1fr]">
        <Ring b={o} />
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            { k: "Wins", v: o.wins, cls: "text-signal" },
            { k: "Draws", v: o.draws, cls: "" },
            { k: "Losses", v: o.losses, cls: "text-danger" },
          ].map((s) => (
            <div key={s.k} className="rounded-2xl border border-line bg-surface px-2 py-3">
              <p className={cn("font-display text-3xl font-extrabold leading-none", s.cls)}>{s.v}</p>
              <p className="mt-1.5 font-mono text-2xs uppercase tracking-widest text-muted">{s.k}</p>
            </div>
          ))}
          <p className="col-span-3 text-sm text-body">
            {o.played} {o.played === 1 ? "game" : "games"} finished
          </p>
        </div>
      </div>

      <div className="relative mt-6 grid gap-4">
        <p className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">vs AI</p>
        <Bar label="Easy" b={record.vsAi.easy} />
        <Bar label="Medium" b={record.vsAi.medium} />
        <Bar label="Hard" b={record.vsAi.hard} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Bar label="Online duels" b={record.online} />
          <Bar label="AI channel" b={record.channel} />
        </div>
      </div>

      <div className="relative mt-6 flex flex-wrap gap-2">
        {streak ? (
          <Badge tone={streak.kind === "win" ? "good" : "neutral"}>
            {streak.count} {STREAK[streak.kind]}
            {streak.count === 1 ? "" : streak.kind === "loss" ? "es" : "s"} in a row
          </Badge>
        ) : null}
        {record.bestWinStreak > 1 ? <Badge tone="good">Best streak · {record.bestWinStreak} wins</Badge> : null}
        {record.fastestWin ? <Badge>Fastest win · {record.fastestWin} moves</Badge> : null}
        {record.hardUnbeaten ? <Badge tone="gold">Unbeaten by Hard AI</Badge> : null}
      </div>

      {record.recent.length ? (
        <div className="relative mt-5 flex items-center gap-3 border-t border-line pt-4">
          <span className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">Last {record.recent.length}</span>
          <span className="flex gap-1.5" aria-label={`Recent results: ${record.recent.join(", ")}`}>
            {record.recent.map((r, i) => (
              <span key={i} title={r} className={cn("size-3 rounded-full", DOT[r], i === 0 && "ring-2 ring-offset-2 ring-offset-(--c-elev) ring-line")} />
            ))}
          </span>
        </div>
      ) : null}
    </article>
  );
}
