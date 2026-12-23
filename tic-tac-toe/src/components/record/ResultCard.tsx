import { MiniBoard } from "@/components/record/MiniBoard";
import { UserAvatar } from "@/components/UserAvatar";
import { OUTCOME_LABEL, opponentPhrase, ownerName, type GameShareData } from "@/lib/record";
import { playerAvatarSrc } from "@/lib/ttt";
import { cn } from "@/lib/utils";

const MODE_LABEL = { ai: "vs AI", pvp: "Online duel", ai_channel: "AI channel" } as const;

function when(iso: string) {
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "2-digit" }) });
}

/** Shareable card for one finished game. */
export function ResultCard({ data, className }: { data: GameShareData; className?: string }) {
  const { game, owner, overall } = data;
  const outcome = game.outcome ?? "draw";
  const name = ownerName(owner);
  const vs = opponentPhrase(game);
  const vsClean = game.opponent.kind === "ai" ? `the ${vs.replace(/^the\s+/i, "")}` : vs;
  const line =
    outcome === "win"
      ? `Beat ${vsClean} in ${game.moves} moves`
      : outcome === "draw"
        ? `Held ${vsClean} to a draw`
        : `Lost to ${vsClean} after ${game.moves} moves`;
  const levelLabel =
    game.aiDifficulty ??
    (game.opponent.kind === "player" ? (game.mode === "ai_channel" ? "Channel" : "Human") : "AI");

  return (
    <article data-outcome={outcome} className={cn("share-card relative overflow-hidden rounded-3xl border border-line bg-elev p-5 sm:p-7", className)}>
      <div className="relative flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <UserAvatar src={playerAvatarSrc(owner)} name={name} size={40} />
          <div className="min-w-0">
            <p className="truncate font-semibold">{name}</p>
            <p className="truncate font-mono text-2xs uppercase tracking-[0.14em] text-muted">
              {MODE_LABEL[game.mode]} · as {game.myMark}
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-line bg-surface px-3 py-1 font-mono text-2xs uppercase tracking-[0.14em] text-muted">
          Tic-Tac-Toe
        </span>
      </div>

      <div className="relative mt-6 grid items-center gap-6 sm:grid-cols-[1fr_auto]">
        <div className="min-w-0">
          <p className="share-outcome font-display text-5xl font-extrabold tracking-tight sm:text-6xl">
            {OUTCOME_LABEL[outcome]}
          </p>
          <p className="mt-2 text-lg font-medium text-body">{line}</p>
          <dl className="mt-5 grid grid-cols-3 gap-2 text-sm">
            <div className="rounded-xl border border-line bg-surface px-3 py-2">
              <dt className="font-mono text-2xs uppercase tracking-widest text-muted">Moves</dt>
              <dd className="mt-0.5 font-semibold">{game.moves}</dd>
            </div>
            <div className="rounded-xl border border-line bg-surface px-3 py-2">
              <dt className="font-mono text-2xs uppercase tracking-widest text-muted">Level</dt>
              <dd className="mt-0.5 font-semibold capitalize">{levelLabel}</dd>
            </div>
            <div className="rounded-xl border border-line bg-surface px-3 py-2">
              <dt className="font-mono text-2xs uppercase tracking-widest text-muted">Date</dt>
              <dd className="mt-0.5 truncate font-semibold">{when(game.finishedAt)}</dd>
            </div>
          </dl>
        </div>
        <MiniBoard board={game.board} line={game.winningLine} size="lg" className="mx-auto sm:mx-0" />
      </div>

      {overall?.played ? (
        <div className="relative mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-4 text-sm">
          <span className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">Career</span>
          <span><b className="text-signal">{overall.wins}</b> {overall.wins === 1 ? "win" : "wins"}</span>
          <span><b className="text-danger">{overall.losses}</b> {overall.losses === 1 ? "loss" : "losses"}</span>
          <span><b>{overall.draws}</b> {overall.draws === 1 ? "draw" : "draws"}</span>
          <span className="ml-auto font-semibold">{overall.winRate}% win rate</span>
        </div>
      ) : null}
    </article>
  );
}
