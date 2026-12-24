"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/components/AuthProvider";
import { FlairButton } from "@/components/FlairButton";
import { detectInAppBrowser, googleLoginUrl } from "@/lib/auth";

const ERRORS: Record<string, string> = {
  google_not_configured: "Google login is not configured on the API yet.",
  missing_code: "Google did not return an auth code. Try again.",
  invalid_state: "Login session expired. Please try again.",
  email_not_verified: "Your Google email is not verified.",
  google_failed: "Google login failed. Try again.",
  db_unavailable:
    "API database is unavailable. Restart backend-api and try again.",
  access_denied: "Google sign-in was cancelled.",
  account_disabled: "This account has been disabled.",
};

function safeNextPath(raw: string | null): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return null;
  return raw;
}

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, loading } = useAuth();
  const errorKey = params.get("error");
  const error = errorKey ? ERRORS[errorKey] || errorKey : null;
  const next = safeNextPath(params.get("next")) || "/account";
  const href = googleLoginUrl("tictactoe");
  const webView = useSyncExternalStore(
    () => () => {},
    () => detectInAppBrowser(),
    () => null,
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.setItem("tictactoe_login_next", next);
    } catch {
      // ignore
    }
  }, [next]);

  useEffect(() => {
    if (!loading && user) {
      router.replace(next);
    }
  }, [loading, user, router, next]);

  if (loading || user) {
    return (
      <section className="shell flex min-h-[70vh] flex-col items-center justify-center py-24">
        <p className="text-sm text-muted">
          {user ? "Already signed in — opening account…" : "Checking session…"}
        </p>
      </section>
    );
  }

  return (
    <section className="shell flex min-h-[70vh] flex-col items-center justify-center py-24">
      <p className="font-mono text-2xs uppercase tracking-[0.2em] text-muted">
        /login
      </p>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">
        Sign in
      </h1>
      <p className="mt-3 max-w-md text-center text-muted">
        Tic-Tac-Toe uses Google only. Your Gmail name and photo are used first —
        you can set a username and custom image later. Same account across
        wpseemol, Locate &amp; Sudoku.
      </p>

      {error ? (
        <p
          role="alert"
          className="mt-6 rounded-xl border border-[color-mix(in_oklab,var(--danger)_40%,transparent)] bg-[color-mix(in_oklab,var(--danger)_10%,transparent)] px-4 py-2 text-sm text-body"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-10 flex w-full max-w-md flex-col items-center gap-4">
        {webView ? (
          <div className="grid w-full gap-2 rounded-2xl border border-line bg-elev p-4 text-left">
            <p className="text-sm font-semibold text-body">Open in your browser to sign in</p>
            <p className="text-xs text-muted">
              Google blocks sign-in inside Messenger, Instagram, and Facebook web views. Tap <b>⋯</b> →{" "}
              <b>Open in browser</b>, or copy this link into Chrome or Safari.
            </p>
            <div className="mt-1 flex flex-wrap gap-2">
              {webView === "android" && typeof window !== "undefined" ? (
                <a
                  href={`intent://${window.location.host}${window.location.pathname}${window.location.search}#Intent;scheme=${window.location.protocol.replace(":", "")};package=com.android.chrome;end`}
                  className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-brand-500 px-4 text-sm font-semibold text-white"
                >
                  Open in Chrome
                </a>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== "undefined") {
                    void navigator.clipboard?.writeText(window.location.href).then(() => setCopied(true));
                  }
                }}
                className="inline-flex h-10 flex-1 items-center justify-center rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-body"
              >
                {copied ? "Link copied" : "Copy link"}
              </button>
            </div>
          </div>
        ) : (
          <FlairButton href={href} variant="ghost" className="px-6! py-3!">
            <GoogleMark />
            Continue with Google
          </FlairButton>
        )}
      </div>

      <Link href="/" className="mt-12 text-sm text-muted hover:text-body">
        ← Back home
      </Link>
    </section>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.2 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.2 6.1 29.3 4 24 4 16.3 4 9.6 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.3 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.1 5.6l.1.1 6.2 5.2C39.2 37.3 44 32 44 24c0-1.2-.1-2.3-.4-3.5z"
      />
    </svg>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <section className="shell py-24 text-center text-muted">
          Checking session…
        </section>
      }
    >
      <LoginInner />
    </Suspense>
  );
}
