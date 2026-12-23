"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { MiniBoard } from "@/components/record/MiniBoard";
import { RecordCard } from "@/components/record/RecordCard";
import { ResultCard } from "@/components/record/ResultCard";
import { ShareDialog } from "@/components/record/ShareDialog";
import type { AuthUser } from "@/lib/auth";
import {
  OUTCOME_LABEL,
  deleteShare,
  fetchHistory,
  fetchMyShares,
  fetchRecord,
  opponentPhrase,
  shareGame,
  shareRecord,
  shareUrl,
  type HistoryFilters,
  type HistoryGame,
  type MyShareItem,
  type PlayerRecord,
} from "@/lib/record";
import { cn } from "@/lib/utils";

const RESULTS: { id: HistoryFilters["result"] | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "win", label: "Wins" },
  { id: "loss", label: "Losses" },
  { id: "draw", label: "Draws" },
];

const MODES: { id: string; label: string; f: Pick<HistoryFilters, "mode" | "difficulty"> }[] = [
  { id: "all", label: "Every mode", f: {} },
  { id: "easy", label: "AI · Easy", f: { mode: "ai", difficulty: "easy" } },
  { id: "medium", label: "AI · Medium", f: { mode: "ai", difficulty: "medium" } },
  { id: "hard", label: "AI · Hard", f: { mode: "ai", difficulty: "hard" } },
  { id: "pvp", label: "Online", f: { mode: "pvp" } },
  { id: "ai_channel", label: "AI channel", f: { mode: "ai_channel" } },
];

const OUTCOME_TONE = {
  win: "border-signal/40 bg-signal/10 text-signal",
  loss: "border-danger/40 bg-danger/10 text-danger",
  draw: "border-line bg-surface text-body",
} as const;

function when(iso: string) {
  return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

type ShareState =
  | { kind: "record"; id: string | null; error: string | null }
  | { kind: "game"; game: HistoryGame; id: string | null; error: string | null }
  | null;

/** Account → Record: career card + every finished game, with share. */
export function RecordHistory({ user }: { user: AuthUser }) {
  const [record, setRecord] = useState<PlayerRecord | null>(null);
  const [result, setResult] = useState<HistoryFilters["result"] | "all">("all");
  const [mode, setMode] = useState("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ games: HistoryGame[]; total: number; pages: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [share, setShare] = useState<ShareState>(null);
  const [myShares, setMyShares] = useState<MyShareItem[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const owner = { id: user.id, name: user.name, username: user.username, firstName: user.firstName, image: user.image };

  const loadShares = useCallback(async () => {
    try {
      setMyShares(await fetchMyShares());
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    fetchRecord().then(setRecord).catch(() => setRecord(null));
    void loadShares();
  }, [loadShares]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const f = MODES.find((m) => m.id === mode)?.f ?? {};
      setData(await fetchHistory({ page, pageSize: 10, ...(result !== "all" ? { result } : {}), ...f }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load your games.");
    } finally {
      setLoading(false);
    }
  }, [page, result, mode]);

  useEffect(() => {
    void load();
  }, [load]);

  async function openShare(next: NonNullable<ShareState>) {
    setShare(next);
    try {
      const id = next.kind === "record" ? await shareRecord() : (await shareGame(next.game.id)).id;
      setShare((s) => (s ? { ...s, id } : s));
      void loadShares();
    } catch (err) {
      setShare((s) => (s ? { ...s, error: err instanceof Error ? err.message : "Couldn't create the link." } : s));
    }
  }

  async function removeShare(id: string) {
    setRemovingId(id);
    try {
      await deleteShare(id);
      setMyShares((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't remove the shared card.");
    } finally {
      setRemovingId(null);
    }
  }

  const shareText =
    share?.kind === "game"
      ? `${OUTCOME_LABEL[share.game.outcome ?? "draw"]} vs ${opponentPhrase(share.game)} on Tic-Tac-Toe by wpseemol`
      : record
        ? `My Tic-Tac-Toe record: ${record.overall.wins}W ${record.overall.draws}D ${record.overall.losses}L (${record.overall.winRate}% wins)`
        : "My Tic-Tac-Toe record";

  return (
    <div className="grid gap-6">
      {record ? (
        record.overall.played ? (
          <RecordCard
            record={record}
            actions={
              <button
                type="button"
                onClick={() => void openShare({ kind: "record", id: null, error: null })}
                className="h-10 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-600"
              >
                Share my record
              </button>
            }
          />
        ) : (
          <div className="rounded-3xl border border-line bg-elev p-6 text-center">
            <p className="font-display text-xl font-bold">No finished games yet</p>
            <p className="mt-1 text-sm text-body">Every game you finish is saved here — wins, losses and draws.</p>
            <Link href="/play/ai" className="mt-4 inline-flex h-11 items-center rounded-xl bg-brand-500 px-5 text-sm font-semibold text-white hover:bg-brand-600">
              Play vs AI
            </Link>
          </div>
        )
      ) : (
        <div className="h-72 animate-pulse rounded-3xl border border-line bg-elev" aria-hidden />
      )}

      <section className="rounded-3xl border border-line bg-elev p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold">Game history</h2>
          {data ? <span className="font-mono text-xs text-body">{data.total} games</span> : null}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <div className="flex rounded-xl border border-line bg-surface p-1" role="tablist" aria-label="Result">
            {RESULTS.map((r) => (
              <button
                key={r.id}
                type="button"
                role="tab"
                aria-selected={result === r.id}
                onClick={() => {
                  setResult(r.id);
                  setPage(1);
                }}
                className={cn(
                  "h-8 rounded-lg px-3 text-sm font-semibold transition-colors",
                  result === r.id ? "bg-brand-500 text-white" : "text-body hover:bg-elev",
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value);
              setPage(1);
            }}
            aria-label="Mode"
            className="h-10 rounded-xl border border-line bg-surface px-3 text-sm font-semibold text-body outline-none focus:border-brand-500"
          >
            {MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        {error ? (
          <p role="alert" className="mt-4 text-sm text-danger">
            {error}
          </p>
        ) : null}

        <ul className={cn("mt-4 grid gap-2 transition-opacity", loading && "opacity-60")}>
          {data?.games.map((g) => {
            const o = g.outcome ?? "draw";
            return (
              <li key={g.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 pr-3">
                <MiniBoard board={g.board} line={g.winningLine} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("rounded-full border px-2 py-0.5 text-xs font-bold", OUTCOME_TONE[o])}>
                      {OUTCOME_LABEL[o]}
                    </span>
                    <span className="truncate text-sm font-semibold">vs {opponentPhrase(g)}</span>
                  </div>
                  <p className="mt-1 truncate text-xs text-body">
                    {g.moves} moves · played {g.myMark} · {when(g.finishedAt)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={() => void openShare({ kind: "game", game: g, id: null, error: null })}
                    className="h-9 rounded-lg border border-line bg-elev px-3 text-xs font-semibold text-body transition-colors hover:border-brand-500/60"
                  >
                    Share
                  </button>
                  <Link
                    href={`/game/${encodeURIComponent(g.id)}`}
                    className="hidden h-9 items-center rounded-lg border border-line bg-elev px-3 text-xs font-semibold text-body transition-colors hover:border-brand-500/60 sm:inline-flex"
                  >
                    Open
                  </Link>
                </div>
              </li>
            );
          })}
          {data && !data.games.length && !loading ? (
            <li className="rounded-2xl border border-line bg-surface p-5 text-center text-sm text-body">No games match these filters.</li>
          ) : null}
        </ul>

        {data && data.pages > 1 ? (
          <div className="mt-4 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => p - 1)}
              className="h-10 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-body disabled:opacity-40"
            >
              Newer
            </button>
            <span className="text-sm text-body">
              Page {page} of {data.pages}
            </span>
            <button
              type="button"
              disabled={page >= data.pages || loading}
              onClick={() => setPage((p) => p + 1)}
              className="h-10 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-body disabled:opacity-40"
            >
              Older
            </button>
          </div>
        ) : null}
      </section>

      {myShares.length > 0 ? (
        <section className="rounded-3xl border border-line bg-elev p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold">Shared cards</h2>
              <p className="mt-0.5 text-xs text-muted">
                Public links you created. Removing a card disables its share URL right away.
              </p>
            </div>
            <span className="font-mono text-xs text-body">{myShares.length} active</span>
          </div>
          <ul className="mt-4 grid gap-2">
            {myShares.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-body">{s.summary}</p>
                  <p className="mt-0.5 font-mono text-2xs text-muted">
                    {s.views} {s.views === 1 ? "view" : "views"} · {when(s.createdAt)}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <Link
                    href={`/s/${encodeURIComponent(s.id)}`}
                    className="inline-flex h-8 items-center rounded-lg border border-line bg-elev px-2.5 text-xs font-semibold text-body transition-colors hover:border-brand-500/60"
                  >
                    View
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(shareUrl(s.id)).then(() => {
                        setCopiedId(s.id);
                        window.setTimeout(() => setCopiedId((c) => (c === s.id ? null : c)), 2000);
                      });
                    }}
                    className="h-8 rounded-lg border border-line bg-elev px-2.5 text-xs font-semibold text-body transition-colors hover:border-brand-500/60"
                  >
                    {copiedId === s.id ? "Copied" : "Copy"}
                  </button>
                  <button
                    type="button"
                    disabled={removingId === s.id}
                    onClick={() => void removeShare(s.id)}
                    className="h-8 rounded-lg border border-line bg-elev px-2.5 text-xs font-semibold text-danger transition-colors hover:border-danger/50 disabled:opacity-50"
                  >
                    {removingId === s.id ? "…" : "Remove"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <ShareDialog
        open={Boolean(share)}
        onOpenChange={(v) => !v && setShare(null)}
        shareId={share?.id ?? null}
        error={share?.error}
        text={shareText}
      >
        {share?.kind === "game" ? (
          <ResultCard data={{ game: share.game, owner, overall: record?.overall ?? { played: 0, wins: 0, losses: 0, draws: 0, winRate: 0 } }} />
        ) : share?.kind === "record" && record ? (
          <RecordCard record={record} owner={owner} />
        ) : null}
      </ShareDialog>
    </div>
  );
}
