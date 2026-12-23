"use client";

import { useState } from "react";
import { FlairButton } from "@/components/FlairButton";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isFirstTime: boolean;
  rewardMode: "winner_ad" | "prize_bond" | "cash_prize";
  onAcknowledge: () => Promise<void>;
};

const RULES = [
  {
    code: "01",
    badge: "Disqualification Rule",
    title: "3 mistakes immediately disqualify your run",
    body: "Every number placement is checked on our PostgreSQL server. If you make 3 wrong placements on a board, the game ends immediately as Disqualified and awards 0 Championship points.",
  },
  {
    code: "02",
    badge: "Ranked vs Practice",
    title: "No hints on ranked runs · No repeat-pattern farming",
    body: "Using a Hint switches that board into Unranked Practice (0 points). Solving the exact same puzzle pattern twice also gives 0 points so nobody can farm one board.",
  },
  {
    code: "03",
    badge: "Server Algorithm Check",
    title: "Easy, Medium & Hard verified tables + speed check",
    body: "Puzzles come from three separate algorithm-verified tables (Easy 100+ pts, Medium 220+ pts, Hard 400+ pts). Solve time is measured strictly by server timestamps with human-speed anti-bot verification.",
  },
  {
    code: "04",
    badge: "Monthly & Yearly Champions",
    title: "Win 1-Month Free Ecosystem Ad · Prize Bond ready",
    body: "At the end of every month and year, #1 on the Playground leaderboard is crowned Champion. Monthly Champions unlock a free 30-day Winner Ad shown across Locate, Tic-Tac-Toe, and Social — and this same verified scoring engine will power upcoming Prize Bond & cash-prize seasons.",
  },
];

export function FirstTimeRulesDialog({
  open,
  onOpenChange,
  isFirstTime,
  rewardMode,
  onAcknowledge,
}: Props) {
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onAcknowledge();
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  const rewardLabel =
    rewardMode === "prize_bond"
      ? "Prize Bond + Winner Ad Season"
      : rewardMode === "cash_prize"
        ? "Cash Prize + Winner Ad Season"
        : "Season 1 · 30-Day Free Winner Ad";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-brand/15 px-2.5 py-0.5 font-mono text-2xs font-semibold tracking-wider text-brand-ink uppercase">
              {isFirstTime ? "Welcome First-Time Player" : "Official Playground Rules"}
            </span>
            <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-2xs text-muted">
              {rewardLabel}
            </span>
          </div>
          <DialogTitle className="mt-1 font-bold">
            Sudoku Championship &amp; Disqualification Rules
          </DialogTitle>
          <DialogDescription>
            Read how scoring, 3-mistake disqualification, and Monthly &amp; Yearly
            winner rewards work before starting your ranked board.
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <div className="grid gap-3 sm:grid-cols-2">
            {RULES.map((r) => (
              <div
                key={r.code}
                className="rounded-2xl border border-line bg-surface p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-2xs font-semibold tracking-wider text-brand-ink uppercase">
                    {r.badge}
                  </span>
                  <span className="grid size-6 place-items-center rounded-lg bg-brand/15 font-mono text-2xs font-bold text-brand-ink">
                    {r.code}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-base font-bold text-body">
                  {r.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-body/80">
                  {r.body}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-2xl border border-brand/35 bg-brand/10 p-4">
            <p className="font-display text-sm font-bold text-body">
              Points Breakdown (Ranked Clean Solves)
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-line bg-elev p-2.5">
                <p className="font-mono text-2xs text-brand-ink uppercase">Easy</p>
                <p className="mt-0.5 font-display text-base font-bold text-body">
                  100 pts
                </p>
                <p className="text-[11px] text-body/75">+25 clean · +35 speed</p>
              </div>
              <div className="rounded-xl border border-line bg-elev p-2.5">
                <p className="font-mono text-2xs text-brand-ink uppercase">Medium</p>
                <p className="mt-0.5 font-display text-base font-bold text-body">
                  220 pts
                </p>
                <p className="text-[11px] text-body/75">+50 clean · +65 speed</p>
              </div>
              <div className="rounded-xl border border-line bg-elev p-2.5">
                <p className="font-mono text-2xs text-brand-ink uppercase">Hard</p>
                <p className="mt-0.5 font-display text-base font-bold text-body">
                  400 pts
                </p>
                <p className="text-[11px] text-body/75">+90 clean · +110 speed</p>
              </div>
            </div>
          </div>
        </DialogBody>

        <DialogFooter>
          <FlairButton
            type="button"
            variant="primary"
            disabled={busy}
            onClick={() => void handleConfirm()}
            className="px-5! py-2.5! text-sm!"
          >
            {busy
              ? "Saving…"
              : isFirstTime
                ? "I understand — Start Playing"
                : "Got it"}
          </FlairButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
