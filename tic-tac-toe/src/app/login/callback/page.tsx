"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { clearToken, fetchMe, setToken } from "@/lib/auth";
import { useAuth } from "@/components/AuthProvider";

function safeNextPath(raw: string | null): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return null;
  return raw;
}

function CallbackInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { setUser } = useAuth();
  const [message, setMessage] = useState("Finishing Google sign-in…");

  useEffect(() => {
    const token = params.get("token");
    const error = params.get("error");
    const nextFromQuery = safeNextPath(params.get("next"));
    if (error) {
      router.replace(`/login?error=${encodeURIComponent(error)}`);
      return;
    }

    // Remove any session token from the browser URL bar immediately.
    try {
      window.history.replaceState({}, "", window.location.pathname);
    } catch {
      // ignore
    }

    void (async () => {
      try {
        if (token) setToken(token);
        const me = await fetchMe();
        if (!me) {
          clearToken();
          router.replace("/login?error=google_failed");
          return;
        }
        setUser(me);

        let next = "/account";
        try {
          const invite = sessionStorage.getItem("ttt_invite_return");
          if (invite) sessionStorage.removeItem("ttt_invite_return");
          const stored = sessionStorage.getItem("tictactoe_login_next");
          if (stored) sessionStorage.removeItem("tictactoe_login_next");
          next =
            nextFromQuery ||
            safeNextPath(invite) ||
            safeNextPath(stored) ||
            "/account";
        } catch {
          // ignore
        }
        router.replace(next);
      } catch {
        clearToken();
        setMessage("Could not complete sign-in.");
        router.replace("/login?error=google_failed");
      }
    })();
  }, [params, router, setUser]);

  return (
    <section className="shell flex min-h-[60vh] items-center justify-center py-24">
      <p className="text-sm text-muted">{message}</p>
    </section>
  );
}

export default function LoginCallbackPage() {
  return (
    <Suspense
      fallback={
        <section className="shell py-24 text-center text-muted">
          Completing sign-in…
        </section>
      }
    >
      <CallbackInner />
    </Suspense>
  );
}
