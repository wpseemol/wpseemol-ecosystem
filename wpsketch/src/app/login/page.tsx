"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { googleLoginUrl } from "@/lib/auth";

const ERRORS: Record<string, string> = {
  access_denied: "Google sign-in was cancelled.",
  account_disabled: "This account has been disabled.",
  email_not_verified: "Your Google email isn't verified yet.",
  invalid_state: "The sign-in link expired. Please try again.",
  google_not_configured: "Google sign-in isn't set up on this server yet.",
};

function LoginInner() {
  const error = useSearchParams().get("error");
  const message = error ? ERRORS[error] || "Could not sign you in. Please try again." : null;

  return (
    <div className="w-full max-w-sm rounded-2xl border border-line bg-elev p-6 text-center shadow-2xl">
      <p className="font-display text-xl font-semibold text-body">Sign in to wpSketch</p>
      <p className="mt-2 text-sm text-body">
        Sign in with Google to save your projects to the cloud and open them on any device.
        Editing works without an account.
      </p>
      {message && (
        <p role="alert" className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-body">
          {message}
        </p>
      )}
      <a
        href={googleLoginUrl()}
        className="mt-5 block rounded-full bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-600"
      >
        Continue with Google
      </a>
      <Link
        href="/"
        className="mt-2 block rounded-full border border-line py-2.5 text-sm font-semibold text-body hover:bg-surface"
      >
        Back to the editor
      </Link>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginInner />
    </Suspense>
  );
}
