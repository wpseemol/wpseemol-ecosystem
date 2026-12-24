"use client";

import { useState } from "react";
import { ResultCard } from "@/components/record/ResultCard";
import { ShareDialog } from "@/components/record/ShareDialog";
import {
  OUTCOME_LABEL,
  loadShare,
  opponentPhrase,
  shareGame,
  type GameShareData,
} from "@/lib/record";
import { cn } from "@/lib/utils";

/** "Share result" for a finished game: publishes the card, then opens the share sheet. */
export function ShareGameButton({ gameId, className }: { gameId: string; className?: string }) {
  const [sheet, setSheet] = useState<{
    forGameId: string;
    open: boolean;
    id: string | null;
    data: GameShareData | null;
    error: string | null;
  }>({ forGameId: gameId, open: false, id: null, data: null, error: null });

  const current = sheet.forGameId === gameId
    ? sheet
    : { forGameId: gameId, open: false, id: null, data: null, error: null };

  async function start() {
    setSheet({ ...current, forGameId: gameId, open: true, error: null });
    if (current.id && current.data) return;
    try {
      const created = await shareGame(gameId);
      let nextData = created.data ?? null;
      if (!nextData) {
        const share = await loadShare(created.id, { preview: true });
        if (share?.kind === "game") nextData = share.data;
      }
      setSheet({ forGameId: gameId, open: true, id: created.id, data: nextData, error: null });
    } catch (err) {
      setSheet((prev) => ({
        forGameId: gameId,
        open: prev.forGameId === gameId ? prev.open : true,
        id: null,
        data: null,
        error: err instanceof Error ? err.message : "Couldn't create the link.",
      }));
    }
  }

  const text = current.data
    ? `${OUTCOME_LABEL[current.data.game.outcome ?? "draw"]} vs ${opponentPhrase(current.data.game)} on Tic-Tac-Toe by wpseemol`
    : "My Tic-Tac-Toe result";

  return (
    <>
      <button
        type="button"
        onClick={() => void start()}
        className={cn(
          "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-elev px-4 text-sm font-semibold text-body transition-colors hover:border-brand-500/60 hover:bg-brand-500/10",
          className,
        )}
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Share result
      </button>
      <ShareDialog
        open={current.open}
        onOpenChange={(open) => setSheet({ ...current, forGameId: gameId, open })}
        shareId={current.id}
        error={current.error}
        text={text}
      >
        {current.data ? <ResultCard data={current.data} /> : !current.error ? <div className="h-72 animate-pulse rounded-3xl border border-line bg-surface" aria-hidden /> : null}
      </ShareDialog>
    </>
  );
}
