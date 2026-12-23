"use client";

import { useEffect, useState } from "react";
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
  const [open, setOpen] = useState(false);
  const [id, setId] = useState<string | null>(null);
  const [data, setData] = useState<GameShareData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setOpen(false);
    setId(null);
    setData(null);
    setError(null);
  }, [gameId]);

  async function start() {
    setOpen(true);
    setError(null);
    if (id && data) return;
    try {
      const created = await shareGame(gameId);
      setId(created.id);
      if (created.data) {
        setData(created.data);
      } else {
        const share = await loadShare(created.id, { preview: true });
        if (share?.kind === "game") setData(share.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create the link.");
    }
  }

  const text = data
    ? `${OUTCOME_LABEL[data.game.outcome ?? "draw"]} vs ${opponentPhrase(data.game)} on Tic-Tac-Toe by wpseemol`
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
      <ShareDialog open={open} onOpenChange={setOpen} shareId={id} error={error} text={text}>
        {data ? <ResultCard data={data} /> : !error ? <div className="h-72 animate-pulse rounded-3xl border border-line bg-surface" aria-hidden /> : null}
      </ShareDialog>
    </>
  );
}
