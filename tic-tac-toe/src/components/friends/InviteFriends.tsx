"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { useAuth } from "@/components/AuthProvider";
import { headerFirstName } from "@/lib/auth";
import { fetchFriendLink, friendLinkUrl, resetFriendLink, type FriendLink } from "@/lib/friend-link";
import { cn } from "@/lib/utils";

const enc = encodeURIComponent;

function isPhone() {
  return typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

type Channel = {
  id: string;
  label: string;
  className: string;
  icon: ReactNode;
  href?: (url: string, text: string) => string;
};

const CHANNELS: Channel[] = [
  {
    id: "whatsapp",
    label: "WhatsApp",
    className: "bg-[#25D366] text-white hover:bg-[#1fb857]",
    href: (url, text) => `https://wa.me/?text=${enc(`${text} ${url}`)}`,
    icon: (
      <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
      </svg>
    ),
  },
  {
    id: "messenger",
    label: "Messenger",
    className: "bg-linear-to-br from-[#00B2FF] to-[#A033FF] text-white hover:brightness-110",
    icon: (
      <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
        <path d="M12 2C6.4 2 2 6.1 2 11.7c0 2.9 1.2 5.5 3.2 7.2v3.5l3-1.7c1.2.3 2.5.5 3.8.5 5.6 0 10-4.1 10-9.6S17.6 2 12 2Zm1 12.9-2.6-2.7-5 2.7 5.5-5.8 2.6 2.7 4.9-2.7-5.4 5.8Z" />
      </svg>
    ),
  },
  {
    id: "telegram",
    label: "Telegram",
    className: "bg-[#229ED9] text-white hover:bg-[#1b8cc2]",
    href: (url, text) => `https://t.me/share/url?url=${enc(url)}&text=${enc(text)}`,
    icon: (
      <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
        <path d="M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.7.8l-4.8-3.6-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2l-11 6.9-4.7-1.5c-1-.3-1-1 .2-1.5L20.6 3c.9-.3 1.6.2 1.3 1.3Z" />
      </svg>
    ),
  },
  {
    id: "email",
    label: "Email",
    className: "border border-line bg-surface text-body hover:border-brand-500/60",
    href: (url, text) =>
      `mailto:?subject=${enc("Play tic-tac-toe with me")}&body=${enc(`${text}\n\n${url}\n\nOpen the link, sign in with Google and we're friends — then challenge me.`)}`,
    icon: (
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <rect x="3" y="5" width="18" height="14" rx="2.5" />
        <path d="m4 7 8 6 8-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
];

/**
 * "Invite friends to play": personal add-me link sent through the player's own
 * WhatsApp / Messenger / Telegram / email — they pick the friend in that app.
 */
export function InviteFriends({ className }: { className?: string }) {
  const { user, loading } = useAuth();
  const [link, setLink] = useState<FriendLink | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const canNative = useSyncExternalStore(
    () => () => {},
    () => typeof navigator !== "undefined" && typeof navigator.share === "function",
    () => false,
  );

  useEffect(() => {
    if (!user) return;
    fetchFriendLink()
      .then(setLink)
      .catch((e) => setError(e instanceof Error ? e.message : "Couldn't load your invite link."));
  }, [user]);

  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(null), 3500);
    return () => window.clearTimeout(t);
  }, [note]);

  const url = link ? friendLinkUrl(link.code) : "";
  const text = user
    ? `${headerFirstName(user)} invited you to play Tic-Tac-Toe! Tap to add me as a friend:`
    : "";

  async function copy(message = "Link copied.") {
    try {
      await navigator.clipboard.writeText(url);
      setNote(message);
    } catch {
      setNote("Copy didn't work — press and hold the link to copy it.");
    }
  }

  async function openMessenger() {
    if (isPhone()) {
      window.location.assign(`fb-messenger://share/?link=${enc(url)}`);
      return;
    }
    await copy("Link copied — paste it in your Messenger chat.");
    window.open("https://www.messenger.com/", "_blank", "noopener,noreferrer");
  }

  async function native() {
    try {
      await navigator.share({ title: "Play Tic-Tac-Toe with me", text, url });
    } catch {
      /* cancelled */
    }
  }

  async function reset() {
    try {
      setLink(await resetFriendLink());
      setNote("New link ready — the old one no longer works.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't make a new link.");
    }
  }

  return (
    <section className={cn("relative overflow-hidden rounded-3xl border border-line bg-elev p-4 sm:p-6", className)}>
      <div className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-brand-500/15 blur-3xl" aria-hidden />
      <div className="relative">
        <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">Invite friends</p>
        <h2 className="mt-1 font-display text-xl font-bold sm:text-2xl">Play with your friends</h2>
        <p className="mt-1 text-sm text-body">
          Send your link in any chat. When they open it and sign in, you&apos;re friends — challenge them right away.
        </p>

        {loading ? (
          <div className="mt-4 h-24 animate-pulse rounded-2xl bg-surface" aria-hidden />
        ) : !user ? (
          <Link
            href="/login?next=%2Ffriends"
            className="mt-4 inline-flex h-11 items-center rounded-xl bg-brand-500 px-5 text-sm font-semibold text-white hover:bg-brand-600"
          >
            Sign in to get your invite link
          </Link>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CHANNELS.map((c) =>
                c.href ? (
                  <a
                    key={c.id}
                    href={url ? c.href(url, text) : undefined}
                    target={c.id === "email" ? undefined : "_blank"}
                    rel="noopener noreferrer"
                    aria-disabled={!url}
                    className={cn(
                      "inline-flex h-12 items-center justify-center gap-2 rounded-2xl px-3 text-sm font-semibold transition-all active:scale-95",
                      c.className,
                      !url && "pointer-events-none opacity-50",
                    )}
                  >
                    {c.icon}
                    {c.label}
                  </a>
                ) : (
                  <button
                    key={c.id}
                    type="button"
                    disabled={!url}
                    onClick={() => void openMessenger()}
                    className={cn(
                      "inline-flex h-12 items-center justify-center gap-2 rounded-2xl px-3 text-sm font-semibold transition-all active:scale-95 disabled:opacity-50",
                      c.className,
                    )}
                  >
                    {c.icon}
                    {c.label}
                  </button>
                ),
              )}
            </div>

            <div className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-surface p-1.5 pl-3">
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-body">{url || "Getting your link…"}</span>
              {canNative ? (
                <button
                  type="button"
                  onClick={() => void native()}
                  disabled={!url}
                  className="h-9 shrink-0 rounded-lg border border-line bg-elev px-3 text-sm font-semibold text-body disabled:opacity-50"
                >
                  More
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => void copy()}
                disabled={!url}
                className="h-9 shrink-0 rounded-lg bg-brand-500 px-3 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
              >
                Copy
              </button>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-body">
              <span role="status">
                {note ??
                  (link?.uses
                    ? `${link.uses} ${link.uses === 1 ? "friend" : "friends"} joined with your link`
                    : "Anyone with this link can add you as a friend.")}
              </span>
              <button type="button" onClick={() => void reset()} className="rounded-lg border border-line px-2.5 py-1 font-semibold text-body hover:border-danger/50 hover:text-danger">
                New link
              </button>
            </div>
            {error ? (
              <p role="alert" className="mt-2 text-sm text-danger">
                {error}
              </p>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
