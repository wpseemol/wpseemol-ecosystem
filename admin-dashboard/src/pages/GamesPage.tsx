import { useEffect, useState } from "react";
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Gamepad2,
  Hourglass,
  ListOrdered,
  Search,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import {
  errorMessage,
  useBulkDeleteGamesMutation,
  useCleanupGamesMutation,
  useDeleteGameMutation,
  useGamesQuery,
} from "@/store/api";
import type { AdminGame, GamePlayerRow } from "@/lib/admin-types";
import { formatNumber, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/ConfirmDialog";
import { ErrorNote, PageHeader } from "@/components/layout/AppShell";
import { StatCard } from "@/components/StatCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, NativeSelect } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/misc";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PlayerDialog, PlayersPanel } from "@/components/games/PlayersPanel";

const MODE_LABEL: Record<AdminGame["mode"], string> = {
  ai: "vs AI",
  pvp: "Online",
  ai_channel: "AI channel",
};
const UNFINISHED = ["waiting", "active", "abandoned"] as const;

function who(p: GamePlayerRow | null, isAi: boolean) {
  if (isAi) return "AI";
  if (!p) return "—";
  return p.username || p.name || p.email;
}

function PlayerLink({
  p,
  ai,
  onOpen,
}: {
  p: GamePlayerRow | null;
  ai: boolean;
  onOpen: (id: string) => void;
}) {
  if (ai || !p) return <span>{who(p, ai)}</span>;
  return (
    <button
      type="button"
      onClick={() => onOpen(p.id)}
      className="rounded-sm font-medium text-body decoration-dotted underline-offset-4 hover:text-brand-500"
      title="Open player details"
    >
      {who(p, false)}
    </button>
  );
}

function MiniBoard({ board }: { board: AdminGame["board"] }) {
  return (
    <div
      className="grid size-11 shrink-0 grid-cols-3 gap-px rounded-md border border-line bg-line p-px"
      aria-hidden
    >
      {board.map((c, i) => (
        <span
          key={i}
          className={cn(
            "grid place-items-center bg-elev text-2xs leading-none font-bold",
            c === "X" ? "text-brand-500" : "text-danger",
          )}
        >
          {c}
        </span>
      ))}
    </div>
  );
}

function Result({ g }: { g: AdminGame }) {
  if (g.status !== "finished") {
    return (
      <Badge variant={g.status === "abandoned" ? "warning" : "secondary"}>
        {g.status}
      </Badge>
    );
  }
  if (g.winner === "draw") return <Badge variant="secondary">Draw</Badge>;
  const aiWon = g.aiPlaysAs === g.winner;
  const name = who(g.winner === "X" ? g.playerX : g.playerO, aiWon);
  return <Badge variant={aiWon ? "danger" : "success"}>{name} won</Badge>;
}

export function GamesPage() {
  const [confirm, confirmDialog] = useConfirm();
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [mode, setMode] = useState("");
  const [status, setStatus] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [cleanupDays, setCleanupDays] = useState(30);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [openPlayer, setOpenPlayer] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(q), 250);
    return () => window.clearTimeout(t);
  }, [q]);

  const {
    data,
    error: queryError,
    isFetching,
  } = useGamesQuery({
    page,
    pageSize,
    q: debouncedQ,
    mode,
    status,
    difficulty,
  });
  const [deleteGame] = useDeleteGameMutation();
  const [bulkDelete, { isLoading: bulkBusy }] = useBulkDeleteGamesMutation();
  const [cleanup, { isLoading: cleanupBusy }] = useCleanupGamesMutation();
  const error = actionError || errorMessage(queryError);

  useEffect(() => {
    setSelected(new Set());
  }, [page, pageSize, debouncedQ, mode, status, difficulty]);

  const resetPage =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(1);
    };

  const s = data?.summary.byStatus ?? {};
  const total = Object.values(s).reduce((a, b) => a + b, 0);
  const inProgress = (s.waiting ?? 0) + (s.active ?? 0);
  const rows = data?.games ?? [];
  const allOnPage = rows.length > 0 && rows.every((g) => selected.has(g.id));

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function removeOne(g: AdminGame) {
    const ok = await confirm({
      title: "Delete this game?",
      description: `${MODE_LABEL[g.mode]} · ${who(g.playerX, g.aiPlaysAs === "X")} vs ${who(g.playerO, g.aiPlaysAs === "O")}. It leaves both players' history and record${g.shares ? `, and its ${g.shares} shared card${g.shares === 1 ? "" : "s"} stop working` : ""}.`,
      confirmLabel: "Delete game",
      danger: true,
    });
    if (!ok) return;
    setActionError("");
    const r = await deleteGame(g.id);
    if ("error" in r) setActionError(errorMessage(r.error) || "Delete failed");
  }

  async function removeSelected() {
    const ids = [...selected];
    const ok = await confirm({
      title: `Delete ${ids.length} game${ids.length === 1 ? "" : "s"}?`,
      description:
        "They leave the players' history and records, and any shared cards of them stop working. This can't be undone.",
      confirmLabel: "Delete selected",
      danger: true,
    });
    if (!ok) return;
    setActionError("");
    const r = await bulkDelete(ids);
    if ("error" in r) setActionError(errorMessage(r.error) || "Delete failed");
    else {
      setNotice(
        `Deleted ${r.data.deleted} game${r.data.deleted === 1 ? "" : "s"}.`,
      );
      setSelected(new Set());
    }
  }

  async function runCleanup() {
    setActionError("");
    setNotice("");
    const body = { olderThanDays: cleanupDays, statuses: [...UNFINISHED] };
    const dry = await cleanup({ ...body, dryRun: true });
    if ("error" in dry) {
      setActionError(errorMessage(dry.error) || "Cleanup failed");
      return;
    }
    if (!dry.data.matched) {
      setNotice(`No unfinished games older than ${cleanupDays} days.`);
      return;
    }
    const ok = await confirm({
      title: `Delete ${formatNumber(dry.data.matched)} unfinished games?`,
      description: `Waiting, active and abandoned games nobody touched for ${cleanupDays}+ days. Finished games (the players' records) are kept.`,
      confirmLabel: "Delete them",
      danger: true,
    });
    if (!ok) return;
    const r = await cleanup(body);
    if ("error" in r) setActionError(errorMessage(r.error) || "Cleanup failed");
    else setNotice(`Deleted ${formatNumber(r.data.deleted)} unfinished games.`);
  }

  return (
    <>
      {confirmDialog}
      <PageHeader
        title="Tic-tac-toe games"
        description="Every game is kept — nothing is deleted automatically. Remove games here when they're no longer needed."
      />
      <ErrorNote>{error}</ErrorNote>
      {notice ? (
        <p className="mb-4 rounded-lg border border-signal/30 bg-signal/10 px-4 py-3 text-sm text-signal">
          {notice}
        </p>
      ) : null}

      <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="All games"
          icon={Gamepad2}
          loading={!data}
          value={formatNumber(total)}
        />
        <StatCard
          label="Finished"
          icon={Trophy}
          loading={!data}
          value={formatNumber(s.finished ?? 0)}
          hint="Players' records"
        />
        <StatCard
          label="In progress"
          icon={Hourglass}
          loading={!data}
          value={formatNumber(inProgress)}
        />
        <StatCard
          label="vs AI"
          icon={Bot}
          loading={!data}
          value={formatNumber(data?.summary.byMode.ai ?? 0)}
          hint={`Online ${formatNumber(data?.summary.byMode.pvp ?? 0)} · Channel ${formatNumber(data?.summary.byMode.ai_channel ?? 0)}`}
        />
      </div>

      <Tabs defaultValue="players">
        <TabsList>
          <TabsTrigger value="players">
            <Users className="size-4" /> Players
          </TabsTrigger>
          <TabsTrigger value="games">
            <ListOrdered className="size-4" /> All games
          </TabsTrigger>
        </TabsList>
        <TabsContent value="players">
          <PlayersPanel />
        </TabsContent>
        <TabsContent value="games">
          <Card className="mb-4 flex-row flex-wrap items-center gap-3 px-4 py-3">
            <Eraser className="size-4 text-muted" />
            <p className="min-w-0 flex-1 text-sm">
              Clear <b>unfinished</b> games not touched for
            </p>
            <NativeSelect
              value={cleanupDays}
              aria-label="Older than"
              className="w-auto"
              onChange={(e) => setCleanupDays(Number(e.target.value))}
            >
              {[7, 30, 90, 365].map((d) => (
                <option key={d} value={d}>
                  {d} days
                </option>
              ))}
            </NativeSelect>
            <Button
              variant="danger-outline"
              size="sm"
              disabled={cleanupBusy}
              onClick={() => void runCleanup()}
            >
              {cleanupBusy ? "Checking…" : "Review & clear"}
            </Button>
          </Card>

          <Card className="gap-0 py-0">
            <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
              <div className="relative min-w-0 flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
                <Input
                  placeholder="Player name, username or email"
                  maxLength={100}
                  value={q}
                  className="pl-9"
                  onChange={(e) => resetPage(setQ)(e.target.value)}
                />
              </div>
              <NativeSelect
                value={mode}
                aria-label="Mode"
                className="w-auto"
                onChange={(e) => resetPage(setMode)(e.target.value)}
              >
                <option value="">All modes</option>
                <option value="ai">vs AI</option>
                <option value="pvp">Online</option>
                <option value="ai_channel">AI channel</option>
              </NativeSelect>
              <NativeSelect
                value={difficulty}
                aria-label="Difficulty"
                className="w-auto"
                onChange={(e) => resetPage(setDifficulty)(e.target.value)}
              >
                <option value="">Any level</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </NativeSelect>
              <NativeSelect
                value={status}
                aria-label="Status"
                className="w-auto"
                onChange={(e) => resetPage(setStatus)(e.target.value)}
              >
                <option value="">Any status</option>
                <option value="finished">Finished</option>
                <option value="active">Active</option>
                <option value="waiting">Waiting</option>
                <option value="abandoned">Abandoned</option>
              </NativeSelect>
              <span className="ml-auto text-xs text-muted">
                {data ? `${formatNumber(data.total)} games` : "Loading…"}
              </span>
            </div>

            {selected.size ? (
              <div className="flex items-center justify-between gap-3 border-b border-line bg-danger/5 px-4 py-2">
                <span className="text-sm font-medium">
                  {selected.size} selected
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelected(new Set())}
                  >
                    Clear
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={bulkBusy}
                    onClick={() => void removeSelected()}
                  >
                    <Trash2 /> Delete selected
                  </Button>
                </div>
              </div>
            ) : null}

            <CardContent
              className={cn(
                "px-0 transition-opacity",
                isFetching && data && "opacity-60",
              )}
            >
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-10 pl-4">
                      <input
                        type="checkbox"
                        aria-label="Select all on this page"
                        className="size-4 accent-brand-500"
                        checked={allOnPage}
                        onChange={() =>
                          setSelected(
                            allOnPage
                              ? new Set()
                              : new Set(rows.map((g) => g.id)),
                          )
                        }
                      />
                    </TableHead>
                    <TableHead>Game</TableHead>
                    <TableHead>Result</TableHead>
                    <TableHead className="hidden md:table-cell">Mode</TableHead>
                    <TableHead className="hidden lg:table-cell">
                      Updated
                    </TableHead>
                    <TableHead className="w-12 pr-4">
                      <span className="sr-only">Delete</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!data
                    ? Array.from({ length: 6 }, (_, i) => (
                        <TableRow key={i}>
                          <TableCell colSpan={6} className="px-4">
                            <Skeleton className="h-11 w-full" />
                          </TableCell>
                        </TableRow>
                      ))
                    : rows.map((g) => (
                        <TableRow
                          key={g.id}
                          data-state={
                            selected.has(g.id) ? "selected" : undefined
                          }
                        >
                          <TableCell className="pl-4">
                            <input
                              type="checkbox"
                              aria-label="Select game"
                              className="size-4 accent-brand-500"
                              checked={selected.has(g.id)}
                              onChange={() => toggle(g.id)}
                            />
                          </TableCell>
                          <TableCell className="max-w-0 w-full">
                            <div className="flex items-center gap-3">
                              <MiniBoard board={g.board} />
                              <div className="min-w-0">
                                <p className="truncate font-medium">
                                  <span className="text-brand-500">X</span>{" "}
                                  <PlayerLink
                                    p={g.playerX}
                                    ai={g.aiPlaysAs === "X"}
                                    onOpen={setOpenPlayer}
                                  />{" "}
                                  <span className="text-muted">vs</span>{" "}
                                  <span className="text-danger">O</span>{" "}
                                  <PlayerLink
                                    p={g.playerO}
                                    ai={g.aiPlaysAs === "O"}
                                    onOpen={setOpenPlayer}
                                  />
                                </p>
                                <p className="truncate text-xs text-muted">
                                  {g.moves} moves
                                  {g.shares ? ` · shared ${g.shares}×` : ""}
                                  <span className="lg:hidden">
                                    {" "}
                                    · {timeAgo(g.updatedAt)}
                                  </span>
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Result g={g} />
                          </TableCell>
                          <TableCell className="hidden whitespace-nowrap md:table-cell">
                            {MODE_LABEL[g.mode]}
                            {g.aiDifficulty ? (
                              <span className="text-muted capitalize">
                                {" "}
                                · {g.aiDifficulty}
                              </span>
                            ) : null}
                          </TableCell>
                          <TableCell className="hidden text-xs whitespace-nowrap text-muted lg:table-cell">
                            {timeAgo(g.updatedAt)}
                          </TableCell>
                          <TableCell className="pr-4">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-danger"
                              onClick={() => void removeOne(g)}
                            >
                              <Trash2 />
                              <span className="sr-only">Delete game</span>
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                </TableBody>
              </Table>
              {data && !rows.length ? (
                <p className="py-10 text-center text-sm text-muted">
                  No games match.
                </p>
              ) : null}
            </CardContent>

            {data ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-3">
                <div className="flex items-center gap-2 text-xs text-muted">
                  <span>
                    Page {page} of {data.pages}
                  </span>
                  <NativeSelect
                    value={pageSize}
                    aria-label="Rows per page"
                    className="h-8 w-auto text-xs"
                    onChange={(e) =>
                      resetPage(setPageSize)(Number(e.target.value))
                    }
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
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    <ChevronLeft /> Prev
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= data.pages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next <ChevronRight />
                  </Button>
                </div>
              </div>
            ) : null}
          </Card>
        </TabsContent>
      </Tabs>
      <PlayerDialog id={openPlayer} onClose={() => setOpenPlayer(null)} />
    </>
  );
}
