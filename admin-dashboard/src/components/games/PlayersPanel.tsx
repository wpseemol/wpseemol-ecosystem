import { useEffect, useState } from "react";
import { Bot, ChevronLeft, ChevronRight, Flame, Medal, Search, Swords, Trophy, Users, Zap } from "lucide-react";
import { errorMessage, usePlayerQuery, usePlayersQuery } from "@/store/api";
import type { GamePlayerRow, PlayerHistoryGame, PlayerStatsRow, PlayersFilters } from "@/lib/admin-types";
import { formatNumber, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ErrorNote } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, NativeSelect } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function playerName(p: Pick<GamePlayerRow, "name" | "username" | "email"> | null) {
  if (!p) return "Deleted user";
  return p.name || (p.username ? `@${p.username}` : p.email);
}

export function PlayerAvatar({ p, size = 36 }: { p: GamePlayerRow | null; size?: number }) {
  const [failed, setFailed] = useState(false);
  const name = playerName(p);
  if (p?.image && !failed) {
    return (
      <img
        src={p.image}
        alt=""
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-brand-500/15 font-semibold text-brand-500"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

const MEDAL = ["text-amber-400", "text-slate-400", "text-orange-500"];

function WinBar({ r }: { r: Pick<PlayerStatsRow, "wins" | "losses" | "draws" | "played"> }) {
  const pct = (n: number) => `${r.played ? (n / r.played) * 100 : 0}%`;
  return (
    <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-line" aria-hidden>
      <span className="bg-signal" style={{ width: pct(r.wins) }} />
      <span className="bg-muted/50" style={{ width: pct(r.draws) }} />
      <span className="bg-danger" style={{ width: pct(r.losses) }} />
    </div>
  );
}

/** Leaderboard: who plays, how many times they won. Click a row → full record. */
export function PlayersPanel() {
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [filters, setFilters] = useState<Omit<PlayersFilters, "q">>({ page: 1, pageSize: 25, sort: "wins" });
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(q), 250);
    return () => window.clearTimeout(t);
  }, [q]);

  const { data, error, isFetching } = usePlayersQuery({ ...filters, q: debouncedQ });
  const set = (patch: Partial<typeof filters>) => setFilters((f) => ({ ...f, page: 1, ...patch }));
  const rankOffset = (filters.page - 1) * filters.pageSize;

  return (
    <>
      <ErrorNote>{errorMessage(error)}</ErrorNote>
      <Card className="gap-0 py-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <Input
              placeholder="Player name, username or email"
              maxLength={100}
              value={q}
              className="pl-9"
              onChange={(e) => {
                setQ(e.target.value);
                set({});
              }}
            />
          </div>
          <NativeSelect
            value={filters.sort}
            aria-label="Sort players"
            className="w-auto"
            onChange={(e) => set({ sort: e.target.value as PlayersFilters["sort"] })}
          >
            <option value="wins">Most wins</option>
            <option value="played">Most games</option>
            <option value="winRate">Best win rate</option>
            <option value="recent">Played recently</option>
          </NativeSelect>
          <span className="ml-auto text-xs text-muted">{data ? `${formatNumber(data.total)} players` : "Loading…"}</span>
        </div>

        <CardContent className={cn("px-0 transition-opacity", isFetching && data && "opacity-60")}>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-12 pl-4">#</TableHead>
                <TableHead>Player</TableHead>
                <TableHead className="text-right">Wins</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Games</TableHead>
                <TableHead className="hidden md:table-cell">W / D / L</TableHead>
                <TableHead className="hidden text-right lg:table-cell">vs AI · Online</TableHead>
                <TableHead className="hidden pr-4 text-right lg:table-cell">Last game</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!data
                ? Array.from({ length: 6 }, (_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={7} className="px-4">
                        <Skeleton className="h-10 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                : data.players.map((r, i) => {
                    const rank = rankOffset + i + 1;
                    return (
                      <TableRow
                        key={r.player.id}
                        className="cursor-pointer"
                        tabIndex={0}
                        onClick={() => setOpenId(r.player.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setOpenId(r.player.id);
                          }
                        }}
                      >
                        <TableCell className="pl-4 font-mono text-xs text-muted">
                          {filters.sort === "wins" && rank <= 3 ? (
                            <Medal className={cn("size-5", MEDAL[rank - 1])} aria-label={`Rank ${rank}`} />
                          ) : (
                            rank
                          )}
                        </TableCell>
                        <TableCell className="max-w-0 w-full">
                          <div className="flex items-center gap-3">
                            <PlayerAvatar p={r.player} />
                            <div className="min-w-0">
                              <p className="truncate font-medium">{playerName(r.player)}</p>
                              <p className="truncate text-xs text-muted">{r.player.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <span className="font-display text-lg font-bold">{formatNumber(r.wins)}</span>
                          <span className="block text-2xs text-muted">{r.winRate}%</span>
                        </TableCell>
                        <TableCell className="hidden text-right sm:table-cell">{formatNumber(r.played)}</TableCell>
                        <TableCell className="hidden min-w-36 md:table-cell">
                          <p className="mb-1 text-xs">
                            <span className="text-signal">{r.wins}</span> / <span className="text-muted">{r.draws}</span> /{" "}
                            <span className="text-danger">{r.losses}</span>
                          </p>
                          <WinBar r={r} />
                        </TableCell>
                        <TableCell className="hidden text-right text-xs whitespace-nowrap lg:table-cell">
                          {r.aiWins} · {r.onlineWins}
                        </TableCell>
                        <TableCell className="hidden pr-4 text-right text-xs whitespace-nowrap text-muted lg:table-cell">
                          {r.lastPlayedAt ? timeAgo(r.lastPlayedAt) : "—"}
                        </TableCell>
                      </TableRow>
                    );
                  })}
            </TableBody>
          </Table>
          {data && !data.players.length ? (
            <p className="py-10 text-center text-sm text-muted">No finished games yet{debouncedQ ? " for that search" : ""}.</p>
          ) : null}
        </CardContent>

        {data ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-3">
            <div className="flex items-center gap-2 text-xs text-muted">
              <span>
                Page {filters.page} of {data.pages}
              </span>
              <NativeSelect
                value={filters.pageSize}
                aria-label="Players per page"
                className="h-8 w-auto text-xs"
                onChange={(e) => set({ pageSize: Number(e.target.value) })}
              >
                {[25, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n} / page
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={filters.page <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
              >
                <ChevronLeft /> Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={filters.page >= data.pages}
                onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
              >
                Next <ChevronRight />
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      <PlayerDialog id={openId} onClose={() => setOpenId(null)} />
    </>
  );
}

const OUTCOME = {
  win: { label: "Won", variant: "success" },
  loss: { label: "Lost", variant: "danger" },
  draw: { label: "Draw", variant: "secondary" },
} as const;

function Stat({ icon: Icon, label, value, hint }: { icon: typeof Trophy; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Icon className="size-3.5" /> {label}
      </p>
      <p className="mt-1 font-display text-xl font-bold">{value}</p>
      {hint ? <p className="text-2xs text-muted">{hint}</p> : null}
    </div>
  );
}

function MiniBoard({ board }: { board: PlayerHistoryGame["board"] }) {
  return (
    <div className="grid size-9 shrink-0 grid-cols-3 gap-px rounded-md border border-line bg-line p-px" aria-hidden>
      {board.map((c, i) => (
        <span
          key={i}
          className={cn("grid place-items-center bg-elev text-2xs leading-none font-bold", c === "X" ? "text-brand-500" : "text-danger")}
        >
          {c}
        </span>
      ))}
    </div>
  );
}

/** One player's details: record by mode / difficulty + last 20 finished games. */
export function PlayerDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data, error, isFetching } = usePlayerQuery(id ?? "", { skip: !id });
  const show = data && data.player.id === id ? data : null;
  const r = show?.record;

  return (
    <Dialog open={Boolean(id)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg">
        <DialogHeader>
          {show ? (
            <div className="flex items-center gap-3">
              <PlayerAvatar p={show.player} size={44} />
              <div className="min-w-0">
                <DialogTitle className="truncate">{playerName(show.player)}</DialogTitle>
                <DialogDescription className="truncate">
                  {show.player.email} · joined {timeAgo(show.player.joinedAt)}
                </DialogDescription>
              </div>
            </div>
          ) : (
            <>
              <DialogTitle>Player</DialogTitle>
              <DialogDescription>{isFetching ? "Loading record…" : errorMessage(error) || " "}</DialogDescription>
            </>
          )}
        </DialogHeader>
        <DialogBody>
          {!show || !r ? (
            <div className="grid gap-3">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : (
            <div className="grid gap-5">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat icon={Trophy} label="Wins" value={formatNumber(r.overall.wins)} hint={`${r.overall.winRate}% of ${r.overall.played}`} />
                <Stat icon={Swords} label="Draws · Losses" value={`${r.overall.draws} · ${r.overall.losses}`} />
                <Stat
                  icon={Flame}
                  label="Best streak"
                  value={`${r.bestWinStreak} win${r.bestWinStreak === 1 ? "" : "s"}`}
                  hint={r.currentStreak ? `Now: ${r.currentStreak.count} ${r.currentStreak.kind}${r.currentStreak.count === 1 ? "" : r.currentStreak.kind === "loss" ? "es" : "s"}` : undefined}
                />
                <Stat icon={Zap} label="Fastest win" value={r.fastestWin ? `${r.fastestWin} moves` : "—"} hint={r.hardUnbeaten ? "Unbeaten on hard" : undefined} />
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Wins by mode</p>
                <div className="grid gap-2">
                  {(
                    [
                      ["vs AI · easy", r.vsAi.easy, Bot],
                      ["vs AI · medium", r.vsAi.medium, Bot],
                      ["vs AI · hard", r.vsAi.hard, Bot],
                      ["Online (friends)", r.online, Users],
                      ["AI channel", r.channel, Swords],
                    ] as const
                  ).map(([label, b, Icon]) => (
                    <div key={label} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 rounded-lg border border-line px-3 py-2">
                      <p className="flex items-center gap-2 text-sm">
                        <Icon className="size-4 text-muted" /> {label}
                      </p>
                      <p className="text-right text-sm">
                        <b>{b.wins}</b> <span className="text-muted">won of {b.played}</span>
                      </p>
                      <div className="col-span-2">
                        <WinBar r={b} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">
                  Last {show.recent.length} finished games{show.unfinished ? ` · ${show.unfinished} unfinished` : ""}
                </p>
                {show.recent.length ? (
                  <ul className="grid gap-1.5">
                    {show.recent.map((g) => (
                      <li key={g.id} className="flex items-center gap-3 rounded-lg border border-line px-3 py-2">
                        <MiniBoard board={g.board} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm">
                            vs <b>{g.opponent.label}</b>
                            <span className="text-muted"> · played {g.myMark}</span>
                          </p>
                          <p className="text-xs text-muted">
                            {g.moves} moves · {timeAgo(g.finishedAt)}
                          </p>
                        </div>
                        {g.outcome ? <Badge variant={OUTCOME[g.outcome].variant}>{OUTCOME[g.outcome].label}</Badge> : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted">No finished games yet.</p>
                )}
              </div>
            </div>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
