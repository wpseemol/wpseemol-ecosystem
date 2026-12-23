"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { FlairButton } from "@/components/FlairButton";
import { detectInAppBrowser, googleLoginUrl } from "@/lib/auth";

const ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Google sign-in is not configured on the API yet (add GOOGLE_CLIENT_ID / SECRET / REDIRECT_URI in backend-api/.env).",
  missing_code: "Google sign-in was cancelled or incomplete.",
  invalid_state: "Sign-in session expired — try again.",
  email_not_verified: "Your Google email must be verified.",
  google_failed: "Could not complete Google sign-in. Try again.",
  db_unavailable:
    "The API could not reach PostgreSQL. Check backend-api DATABASE_URL and migrations.",
  access_denied: "Google sign-in was cancelled.",
  account_disabled: "This account has been disabled.",
};

function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/play";
  return raw;
}

function LoginInner() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const errKey = params.get("error");
  const error = errKey ? (ERROR_MESSAGES[errKey] ?? errKey) : null;
  const next = safeNextPath(params.get("next"));
  const href = googleLoginUrl("sudoku");
  const [inApp, setInApp] = useState<"android" | "other" | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setInApp(detectInAppBrowser());
  }, []);

  useEffect(() => {
    if (!loading && user) {
      router.replace(next);
    }
  }, [loading, user, router, next]);

  if (loading || user) {
    return (
      <section className="shell flex min-h-[70vh] flex-col items-center justify-center py-24">
        <p className="text-sm text-muted">
          {user ? "Already signed in — opening Playground…" : "Checking session…"}
        </p>
      </section>
    );
  }

  return (
    <section className="shell flex min-h-[70vh] flex-col items-center justify-center py-24">
      <p className="font-mono text-2xs tracking-[0.2em] text-muted uppercase">/login</p>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">
        Sign in to Sudoku
      </h1>
      <p className="mt-3 max-w-md text-center text-muted">
        One Google account covers wpseemol, Locate, Tic-Tac-Toe, and Sudoku. Sign
        in to save every server game, claim first-solver patterns, and compete for
        Monthly &amp; Yearly Champion rewards.
      </p>

      {error ? (
        <p
          role="alert"
          className="mt-6 max-w-md rounded-xl border border-danger/40 bg-danger/10 px-4 py-2.5 text-center text-sm text-body"
        >
          {error}
        </p>
      ) : null}

      {inApp ? (
        <div className="mt-8 w-full max-w-md rounded-2xl border border-brand-400/40 bg-elev p-5 text-center">
          <p className="font-display text-base font-bold text-body">
            Open in {inApp === "android" ? "Chrome" : "Safari or Chrome"} to sign in
          </p>
          <p className="mt-1.5 text-sm text-body/75">
            Google blocks sign-in inside chat apps. Open this page in your normal browser.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {inApp === "android" && typeof window !== "undefined" ? (
              <a
                href={`intent://${window.location.host}${window.location.pathname}${window.location.search}#Intent;scheme=${window.location.protocol.replace(":", "")};package=com.android.chrome;end`}
                className="inline-flex h-11 items-center rounded-xl bg-brand-500 px-5 text-sm font-semibold text-white"
              >
                Open in Chrome
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(window.location.href).then(() => {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 2000);
                });
              }}
              className="h-11 rounded-xl border border-line bg-surface px-5 text-sm font-semibold text-body"
            >
              {copied ? "Link copied" : "Copy page link"}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-10 flex flex-col items-center gap-4">
          <FlairButton
            href={href}
            variant="ghost"
            className="px-6! py-3!"
            onClick={() => {
              if (next !== "/play") sessionStorage.setItem("sudoku_login_next", next);
              else sessionStorage.removeItem("sudoku_login_next");
            }}
          >
            <GoogleMark />
            Continue with Google
          </FlairButton>
        </div>
      )}

      <Link href="/" className="mt-12 text-sm text-muted hover:text-body">
        ← Back to Sudoku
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
