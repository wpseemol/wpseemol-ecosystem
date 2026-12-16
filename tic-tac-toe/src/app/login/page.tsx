"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { FlairButton } from "@/components/FlairButton";
import { googleLoginUrl } from "@/lib/auth";

function LoginInner() {
  const params = useSearchParams();
  const error = params.get("error");

  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-20 text-center">
      <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
        /login
      </p>
      <h1 className="mt-3 font-display text-4xl font-bold text-body">Sign in</h1>
      <p className="mt-3 text-sm text-muted">
        TIC-TAC-TOE uses Google only — same account as wpseemol &amp; locate.
      </p>
      {error ? (
        <p className="mt-6 rounded-full border border-danger/50 px-4 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
      <FlairButton
        href={googleLoginUrl("tictactoe")}
        variant="primary"
        className="mt-8"
      >
        Continue with Google
      </FlairButton>
      <Link href="/" className="mt-8 text-sm text-muted transition-colors hover:text-body">
        ← Back home
      </Link>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
