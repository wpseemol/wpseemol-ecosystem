"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { acceptFriendLink } from "@/lib/friend-link";

/** Messenger / Facebook / Instagram / LINE web views — Google blocks sign-in there. */
function inAppBrowser(): "android" | "other" | null {
  const ua = navigator.userAgent;
  if (!/FBAN|FBAV|FB_IAB|FBIOS|Messenger|Instagram|Line\//i.test(ua)) return null;
  return /Android/i.test(ua) ? "android" : "other";
}

function OpenInBrowser({ kind }: { kind: "android" | "other" }) {
  const [copied, setCopied] = useState(false);
  const url = window.location.href;
  const chromeIntent = `intent://${url.replace(/^https?:\/\//, "")}#Intent;scheme=https;package=com.android.chrome;end`;

  return (
    <div className="grid gap-2 rounded-2xl border border-line bg-surface p-3 text-left">
      <p className="text-sm font-semibold">Open this page in your browser to sign in</p>
      <p className="text-xs text-body">
        Google sign-in doesn&apos;t work inside this app&apos;s built-in browser. Tap the <b>⋯</b> menu and choose{" "}
        <b>Open in browser</b>, or copy the link into Chrome or Safari.
      </p>
      <div className="grid grid-cols-2 gap-2">
        {kind === "android" ? (
          <a href={chromeIntent} className="inline-flex h-10 items-center justify-center rounded-xl bg-brand-500 px-3 text-sm font-semibold text-white">
            Open in Chrome
          </a>
        ) : null}
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(url).then(() => setCopied(true));
          }}
          className="inline-flex h-10 items-center justify-center rounded-xl border border-line bg-elev px-3 text-sm font-semibold text-body"
        >
          {copied ? "Link copied" : "Copy link"}
        </button>
      </div>
    </div>
  );
}

export function AddFriendAction({ code, fromId, fromName }: { code: string; fromId: string; fromName: string }) {
  const { user, loading } = useAuth();
  const [state, setState] = useState<"idle" | "busy" | "friends" | "already">("idle");
  const [error, setError] = useState<string | null>(null);
  const [webView, setWebView] = useState<"android" | "other" | null>(null);

  useEffect(() => {
    setWebView(inAppBrowser());
  }, []);

  async function accept() {
    setState("busy");
    setError(null);
    try {
      const r = await acceptFriendLink(code);
      setState(r.status);
    } catch (e) {
      setState("idle");
      setError(e instanceof Error ? e.message : "Couldn't add your friend. Try again.");
    }
  }

  const btn =
    "inline-flex min-h-12 w-full items-center justify-center rounded-2xl px-5 py-2.5 text-base leading-tight font-semibold text-balance transition-all active:scale-95";

  if (loading) return <div className="mt-6 h-12 animate-pulse rounded-2xl bg-surface" aria-hidden />;

  if (!user) {
    if (webView) {
      return (
        <div className="mt-6">
          <OpenInBrowser kind={webView} />
        </div>
      );
    }
    return (
      <div className="mt-6 grid gap-2">
        <Link href={`/login?next=${encodeURIComponent(`/add/${code}`)}`} className={`${btn} bg-brand-500 text-white hover:bg-brand-600`}>
          Sign in with Google to accept
        </Link>
        <p className="text-xs text-body">One tap sign-in. You come right back here to add {fromName}.</p>
      </div>
    );
  }

  if (user.id === fromId) {
    return (
      <div className="mt-6 grid gap-2">
        <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-body">
          This is your own invite link — send it to a friend in WhatsApp, Messenger, Telegram or email.
        </p>
        <Link href="/friends" className={`${btn} border border-line bg-surface text-body hover:border-brand-500/60`}>
          Back to friends
        </Link>
      </div>
    );
  }

  if (state === "friends" || state === "already") {
    return (
      <div className="mt-6 grid gap-2">
        <p role="status" className="flex items-center justify-center gap-2 rounded-xl border border-signal/30 bg-signal/10 px-4 py-3 text-sm font-semibold text-signal">
          <svg viewBox="0 0 20 20" className="size-4" fill="currentColor" aria-hidden>
            <path d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.6l7.3-7.3a1 1 0 0 1 1.4 0Z" />
          </svg>
          {state === "friends" ? `You and ${fromName} are now friends` : `You and ${fromName} are already friends`}
        </p>
        <Link href="/play/online" className={`${btn} bg-brand-500 text-white hover:bg-brand-600`}>
          Challenge {fromName} now
        </Link>
        <Link href="/friends" className={`${btn} border border-line bg-surface text-body hover:border-brand-500/60`}>
          See my friends
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-6 grid gap-2">
      <button type="button" onClick={() => void accept()} disabled={state === "busy"} className={`${btn} bg-brand-500 text-white hover:bg-brand-600 disabled:opacity-60`}>
        {state === "busy" ? "Adding…" : `Add ${fromName} as a friend`}
      </button>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
