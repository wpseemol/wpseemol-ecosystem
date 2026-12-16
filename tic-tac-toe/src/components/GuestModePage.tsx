"use client";

import Link from "next/link";
import { Board } from "@/components/Board";
import { BrandAdSlot } from "@/components/BrandAdSlot";
import { FlairButton } from "@/components/FlairButton";
import type { Cell } from "@/lib/ttt";

export type GuestModeKey = "ai" | "online" | "ai-channel" | "friends";

function AdColumn({
  prefers,
}: {
  prefers: Array<"tool" | "portfolio" | "package" | "hire">;
}) {
  return (
    <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
      <BrandAdSlot
        format="box"
        preferKind={prefers[0]}
        allowEmpty={false}
        className="!max-w-none shadow-lg"
      />
      <BrandAdSlot
        format="sky"
        preferKind={prefers[1] ?? prefers[0]}
        allowEmpty={false}
        className="!max-w-none shadow-lg"
      />
      <BrandAdSlot
        format="banner"
        preferKind={prefers[2] ?? "hire"}
        allowEmpty={false}
        className="!max-w-none shadow-lg lg:hidden"
      />
    </aside>
  );
}

function LoginCtas({
  next,
  primary,
}: {
  next: string;
  primary: string;
}) {
  return (
    <div className="flex flex-wrap gap-3">
      <FlairButton
        href={`/login?next=${encodeURIComponent(next)}`}
        variant="primary"
      >
        {primary}
      </FlairButton>
      <FlairButton href="/" variant="ghost">
        Arena home
      </FlairButton>
    </div>
  );
}

/** vs AI — large board hero, duel framing */
function GuestAi() {
  const board: Cell[] = ["X", "O", "X", "", "O", "", "", "", "X"];
  return (
    <div className="shell py-8 sm:py-12">
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div>
          <p className="font-mono text-2xs uppercase tracking-[0.18em] text-brand-ink">
            Solo duel · /play/ai
          </p>
          <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            Beat the machine
            <span className="mt-1 block text-[0.45em] font-semibold tracking-normal text-muted">
              or force the draw
            </span>
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted sm:text-[15px]">
            You are X. Server-side minimax plays O — no soft AI, no random
            blunders. Sign in so every match saves and you can resume.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {["Perfect minimax", "Saved history", "Shared Google login"].map(
              (t) => (
                <span
                  key={t}
                  className="rounded-full border border-line bg-elev px-3 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-muted"
                >
                  {t}
                </span>
              ),
            )}
          </div>
          <div className="mt-8">
            <LoginCtas next="/play/ai" primary="Sign in to start a duel" />
          </div>
        </div>

        <div className="rounded-card border border-line bg-elev p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
              Preview board
            </p>
            <span className="rounded-full bg-brand/15 px-2 py-0.5 font-mono text-[10px] text-brand-ink">
              You X · AI O
            </span>
          </div>
          <div className="mx-auto mt-4 max-w-[16rem]">
            <Board board={board} disabled />
          </div>
          <p className="mt-3 text-center text-xs text-muted">
            Sample position — interactive after sign-in
          </p>
        </div>
      </div>

      <div className="mt-12 grid gap-8 border-t border-line pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,17rem)]">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              t: "Why sign in?",
              d: "Matches persist on your account — continue or review later.",
            },
            {
              t: "Fair fight",
              d: "Same rules as online: one mark per turn, server validates.",
            },
            {
              t: "Warm-up",
              d: "Practice before you challenge friends in online mode.",
            },
          ].map((x) => (
            <div
              key={x.t}
              className="rounded-xl border border-line bg-surface px-4 py-4"
            >
              <p className="font-display text-sm font-semibold">{x.t}</p>
              <p className="mt-1 text-xs text-muted sm:text-sm">{x.d}</p>
            </div>
          ))}
        </div>
        <AdColumn prefers={["tool", "package", "hire"]} />
      </div>
    </div>
  );
}

/** Online — two seats, invite rail, no shared board card */
function GuestOnline() {
  return (
    <div className="shell py-8 sm:py-12">
      <header className="max-w-2xl">
        <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
          /play/online · person vs person
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
          Challenge someone real
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Friend requests, email invites, and live boards — not a solo AI
          preview. Sign in to open your challenge inbox.
        </p>
      </header>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        <div className="rounded-card border border-dashed border-brand-400/50 bg-elev p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-brand-ink">
            Seat A · you
          </p>
          <p className="mt-3 font-display text-2xl font-semibold">Waiting…</p>
          <p className="mt-1 text-sm text-muted">Sign in to claim this seat</p>
        </div>
        <div className="rounded-card border border-line bg-surface p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
            Seat B · opponent
          </p>
          <p className="mt-3 font-display text-2xl font-semibold text-muted">
            Friend or invite
          </p>
          <p className="mt-1 text-sm text-muted">
            Challenge roster or email a Gmail guest
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,17rem)]">
        <div className="space-y-6">
          <ol className="space-y-3">
            {[
              "Add friends from /friends (search name or email).",
              "Send a play request — they accept and the board opens.",
              "Or email-invite someone new; they Google-login to join.",
            ].map((step, i) => (
              <li
                key={step}
                className="flex gap-3 rounded-xl border border-line bg-elev px-4 py-3 text-sm text-muted"
              >
                <span className="font-mono text-brand-ink">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <LoginCtas
            next="/play/online"
            primary="Sign in to challenge friends"
          />
          <p className="text-xs text-muted">
            Already connected?{" "}
            <Link href="/friends" className="text-brand-ink underline">
              Open friends
            </Link>{" "}
            after login.
          </p>
        </div>
        <AdColumn prefers={["portfolio", "hire", "package"]} />
      </div>
    </div>
  );
}

/** AI channel — lobby strip + open-table metaphor */
function GuestAiChannel() {
  return (
    <div className="shell py-8 sm:py-12">
      <div className="overflow-hidden rounded-card border border-line bg-elev">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 sm:px-5">
          <div>
            <p className="font-mono text-2xs uppercase tracking-[0.16em] text-muted">
              Channel lobby
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              AI channel
            </h1>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-signal/40 bg-signal/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-signal">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-signal" />
            Public tables
          </span>
        </div>

        <div className="grid gap-0 lg:grid-cols-[1fr_minmax(14rem,18rem)]">
          <div className="space-y-0 p-5 sm:p-6">
            <p className="max-w-xl text-sm text-muted">
              Drop into a shared AI-hosted table — join an open seat or open a
              new one. No friend pick required.
            </p>
            <div className="mt-6 space-y-2">
              {["Table · waiting for seat", "Table · AI hosting", "Table · open"].map(
                (row, i) => (
                  <div
                    key={row}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-ink/40 px-4 py-3"
                    style={{ opacity: 1 - i * 0.18 }}
                  >
                    <span className="font-mono text-xs text-body">{row}</span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                      {i === 0 ? "Join after login" : "Sample"}
                    </span>
                  </div>
                ),
              )}
            </div>
            <div className="mt-8">
              <LoginCtas
                next="/play/ai-channel"
                primary="Sign in to join the channel"
              />
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-6 text-xs text-muted">
              <li>AI keeps the table paced</li>
              <li>Fast drop-in matches</li>
              <li>
                Prefer private?{" "}
                <Link href="/play/ai" className="text-brand-ink underline">
                  vs AI
                </Link>
              </li>
            </ul>
          </div>
          <div className="border-t border-line p-4 lg:border-t-0 lg:border-l">
            <BrandAdSlot
              format="box"
              preferKind="tool"
              allowEmpty={false}
              className="!max-w-none shadow-md"
            />
            <div className="mt-4">
              <BrandAdSlot
                format="box"
                preferKind="portfolio"
                allowEmpty={false}
                className="!max-w-none shadow-md"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8">
        <BrandAdSlot
          format="banner"
          preferKind="package"
          allowEmpty={false}
          className="!max-w-none shadow-lg"
        />
      </div>
    </div>
  );
}

/** Friends — search mock + roster cards */
function GuestFriends() {
  return (
    <div className="shell py-8 sm:py-12">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(16rem,20rem)]">
        <div>
          <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
            /friends · roster
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Find players. Build a roster.
          </h1>
          <p className="mt-3 max-w-xl text-sm text-muted">
            Search by name, username, or email. Send requests, accept invites,
            then challenge from online play — same Google account as the rest of
            wpseemol.
          </p>

          <div className="mt-8 rounded-card border border-line bg-elev p-4 sm:p-5">
            <label className="block">
              <span className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
                Preview · search
              </span>
              <div className="relative mt-2">
                <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted">
                  ⌕
                </span>
                <input
                  disabled
                  readOnly
                  value=""
                  placeholder="Sign in to search players…"
                  className="w-full cursor-not-allowed rounded-xl border border-line bg-surface py-3 pr-4 pl-10 text-sm text-muted outline-none"
                />
              </div>
            </label>
            <ul className="mt-4 divide-y divide-line overflow-hidden rounded-xl border border-dashed border-line">
              {["Arena players appear here", "Add friend · pending · accept"].map(
                (line) => (
                  <li
                    key={line}
                    className="px-4 py-3 text-sm text-muted"
                  >
                    {line}
                  </li>
                ),
              )}
            </ul>
          </div>

          <div className="mt-6">
            <LoginCtas next="/friends" primary="Sign in to manage friends" />
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-card border border-line bg-surface p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
              After login
            </p>
            <ul className="mt-3 space-y-2 text-sm text-body">
              <li className="flex justify-between gap-2 border-b border-line pb-2">
                <span>Incoming requests</span>
                <span className="text-muted">Accept / decline</span>
              </li>
              <li className="flex justify-between gap-2 border-b border-line pb-2">
                <span>Your friends</span>
                <span className="text-muted">Challenge</span>
              </li>
              <li className="flex justify-between gap-2">
                <span>Sent requests</span>
                <span className="text-muted">Pending</span>
              </li>
            </ul>
          </div>
          <BrandAdSlot
            format="box"
            preferKind="hire"
            allowEmpty={false}
            className="!max-w-none shadow-lg"
          />
          <BrandAdSlot
            format="box"
            preferKind="package"
            allowEmpty={false}
            className="!max-w-none shadow-lg"
          />
        </div>
      </div>

      <div className="mt-10 grid gap-3 border-t border-line pt-8 sm:grid-cols-3">
        {[
          { href: "/play/online", label: "Online", d: "Challenge after connect" },
          { href: "/play/ai", label: "vs AI", d: "Warm up alone" },
          { href: "/", label: "Arena", d: "All modes" },
        ].map((r) => (
          <Link
            key={r.href}
            href={r.href}
            className="rounded-xl border border-line bg-elev px-4 py-3 transition-colors hover:border-brand-400"
          >
            <p className="font-mono text-2xs uppercase tracking-[0.14em] text-brand-ink">
              {r.label}
            </p>
            <p className="mt-1 text-sm text-muted">{r.d}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function GuestModePage({ mode }: { mode: GuestModeKey }) {
  if (mode === "ai") return <GuestAi />;
  if (mode === "online") return <GuestOnline />;
  if (mode === "ai-channel") return <GuestAiChannel />;
  return <GuestFriends />;
}
