"use client";

import Link from "next/link";
import { Board } from "@/components/Board";
import { BrandAdSlot } from "@/components/BrandAdSlot";
import { FlairButton } from "@/components/FlairButton";
import type { Cell } from "@/lib/ttt";

export type GuestModeKey = "ai" | "online" | "ai-channel" | "friends";

type Feature = { label: string; detail: string };
type Stat = { label: string; value: string };
type Related = { href: string; label: string; detail: string };

const DEMO_BOARDS: Record<GuestModeKey, Cell[]> = {
  ai: ["X", "O", "X", "", "O", "", "", "", "X"],
  online: ["X", "", "O", "", "X", "", "O", "", ""],
  "ai-channel": ["", "X", "O", "X", "O", "", "", "X", ""],
  friends: ["X", "X", "O", "O", "X", "", "", "O", "X"],
};

const COPY: Record<
  GuestModeKey,
  {
    path: string;
    title: string;
    tagline: string;
    body: string;
    loginNext: string;
    cta: string;
    features: Feature[];
    stats: Stat[];
    related: Related[];
  }
> = {
  ai: {
    path: "/play/ai",
    title: "Play vs AI",
    tagline: "Unbeatable practice · saved history",
    body: "You play as X. The arena AI answers as O with perfect minimax — every fork, block, and win line is calculated server-side. Sign in so matches save to your account and you can continue later.",
    loginNext: "/play/ai",
    cta: "Sign in to start a duel",
    features: [
      {
        label: "Perfect minimax",
        detail: "No random blunders — force a draw or lose honestly.",
      },
      {
        label: "Saved matches",
        detail: "Resume active games and review recent results.",
      },
      {
        label: "Shared Google login",
        detail: "Same wpseemol account as Locate, Social, and more.",
      },
    ],
    stats: [
      { label: "You", value: "X" },
      { label: "AI", value: "O" },
      { label: "Mode", value: "Solo" },
    ],
    related: [
      {
        href: "/play/online",
        label: "Online",
        detail: "Challenge friends instead",
      },
      {
        href: "/play/ai-channel",
        label: "AI channel",
        detail: "Shared public AI table",
      },
      { href: "/friends", label: "Friends", detail: "Build your roster" },
    ],
  },
  online: {
    path: "/play/online",
    title: "Play online",
    tagline: "Friends · email invites · live boards",
    body: "Challenge accepted friends, answer incoming play requests, or email-invite someone who is not on the arena yet. They sign in with Google, join the board, and you play turn-by-turn with undo where the rules allow.",
    loginNext: "/play/online",
    cta: "Sign in to challenge friends",
    features: [
      {
        label: "Friend challenges",
        detail: "Send and accept play requests from your roster.",
      },
      {
        label: "Email invites",
        detail: "Invite by Gmail — they create an account on accept.",
      },
      {
        label: "Active boards",
        detail: "Jump back into waiting or in-progress matches.",
      },
    ],
    stats: [
      { label: "Mode", value: "PvP" },
      { label: "Seats", value: "2" },
      { label: "Sync", value: "Live" },
    ],
    related: [
      { href: "/friends", label: "Friends", detail: "Search & request" },
      { href: "/play/ai", label: "vs AI", detail: "Practice first" },
      {
        href: "/play/ai-channel",
        label: "AI channel",
        detail: "Open public seat",
      },
    ],
  },
  "ai-channel": {
    path: "/play/ai-channel",
    title: "AI channel",
    tagline: "Public table · open seat · AI host",
    body: "Drop into a shared channel where the arena AI hosts the board. Join an open seat or open a new table — useful when you want a quick match without picking a friend first.",
    loginNext: "/play/ai-channel",
    cta: "Sign in to join the channel",
    features: [
      {
        label: "Open seats",
        detail: "Join a waiting channel game when one exists.",
      },
      {
        label: "AI-hosted",
        detail: "The arena keeps the table honest and paced.",
      },
      {
        label: "Quick drop-in",
        detail: "No friend challenge required — just join.",
      },
    ],
    stats: [
      { label: "Host", value: "AI" },
      { label: "Access", value: "Public" },
      { label: "Pace", value: "Fast" },
    ],
    related: [
      { href: "/play/ai", label: "vs AI", detail: "Private duel" },
      { href: "/play/online", label: "Online", detail: "Friend match" },
      { href: "/", label: "Arena", detail: "All modes" },
    ],
  },
  friends: {
    path: "/friends",
    title: "Friends",
    tagline: "Search · request · challenge",
    body: "Find players by name, username, or email. Send friend requests, accept incoming invites, then jump to online play to challenge them. Your roster syncs with the same Google account across wpseemol tools.",
    loginNext: "/friends",
    cta: "Sign in to manage friends",
    features: [
      {
        label: "Live search",
        detail: "Type two+ characters to find arena players.",
      },
      {
        label: "Request flow",
        detail: "Pending outgoing and incoming stays clear.",
      },
      {
        label: "One-click challenge",
        detail: "Accepted friends go straight to online play.",
      },
    ],
    stats: [
      { label: "Find", value: "Search" },
      { label: "Link", value: "Request" },
      { label: "Play", value: "Online" },
    ],
    related: [
      {
        href: "/play/online",
        label: "Online",
        detail: "Challenge after connect",
      },
      { href: "/play/ai", label: "vs AI", detail: "Warm up alone" },
      { href: "/", label: "Arena", detail: "Home" },
    ],
  },
};

export function GuestModePage({ mode }: { mode: GuestModeKey }) {
  const copy = COPY[mode];
  const board = DEMO_BOARDS[mode];

  return (
    <div className="shell py-8 sm:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="min-w-0 max-w-2xl">
          <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
            {copy.path}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {copy.title}
          </h1>
          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.14em] text-brand-ink">
            {copy.tagline}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted sm:text-[15px]">
            {copy.body}
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-2 text-center text-xs sm:gap-3">
          {copy.stats.map((s) => (
            <div
              key={s.label}
              className="min-w-[4.25rem] rounded-xl border border-line bg-elev px-3 py-2"
            >
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                {s.label}
              </dt>
              <dd className="mt-0.5 font-display text-base font-semibold text-brand-ink sm:text-lg">
                {s.value}
              </dd>
            </div>
          ))}
        </dl>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,17rem)] lg:items-start">
        <div className="min-w-0 space-y-8">
          <section
            aria-labelledby="guest-preview-heading"
            className="rounded-card border border-line bg-elev p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
                  Preview
                </p>
                <h2
                  id="guest-preview-heading"
                  className="mt-1 font-display text-xl font-semibold tracking-tight sm:text-2xl"
                >
                  What you unlock after sign-in
                </h2>
              </div>
              <span className="rounded-full border border-brand-500/35 bg-brand-500/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-brand-ink">
                Guest view
              </span>
            </div>

            <div className="mt-6 grid gap-6 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:items-center">
              <div className="mx-auto w-full max-w-[14rem] opacity-90">
                <Board board={board} disabled />
                <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                  Sample board · not interactive
                </p>
              </div>
              <ul className="space-y-3">
                {copy.features.map((f) => (
                  <li
                    key={f.label}
                    className="rounded-xl border border-line bg-surface px-4 py-3"
                  >
                    <p className="font-display text-sm font-semibold text-body">
                      {f.label}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted sm:text-sm">
                      {f.detail}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <FlairButton
                href={`/login?next=${encodeURIComponent(copy.loginNext)}`}
                variant="primary"
              >
                {copy.cta}
              </FlairButton>
              <FlairButton href="/" variant="ghost">
                Arena home
              </FlairButton>
            </div>
          </section>

          <section aria-labelledby="guest-related-heading">
            <h2
              id="guest-related-heading"
              className="font-display text-xl font-semibold tracking-tight"
            >
              More in the arena
            </h2>
            <ul className="mt-3 divide-y divide-line overflow-hidden rounded-card border border-line">
              {copy.related.map((r) => (
                <li key={r.href}>
                  <Link
                    href={r.href}
                    className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3.5 transition-colors hover:bg-surface"
                  >
                    <span className="font-mono text-2xs uppercase tracking-[0.14em] text-brand-ink">
                      {r.label}
                    </span>
                    <span className="text-sm text-muted">{r.detail}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          <BrandAdSlot
            format="box"
            allowEmpty={false}
            className="!max-w-none shadow-lg"
          />
          <BrandAdSlot
            format="sky"
            allowEmpty={false}
            className="!max-w-none shadow-lg"
          />
          <BrandAdSlot
            format="banner"
            allowEmpty={false}
            className="!max-w-none shadow-lg lg:hidden"
          />
        </aside>
      </div>
    </div>
  );
}
