"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { clearToken, fetchMe, setToken } from "@/lib/auth";

function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/play";
  return raw;
}

function CallbackInner() {
  const { setUser } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [message, setMessage] = useState("Signing you in…");

  useEffect(() => {
    const token = params.get("token");
    const err = params.get("error");
    const storedNext = sessionStorage.getItem("sudoku_login_next");
    sessionStorage.removeItem("sudoku_login_next");
    const dest = safeNextPath(params.get("next") || storedNext);

    if (err) {
      router.replace(`/login?error=${encodeURIComponent(err)}`);
      return;
    }

    (async () => {
      try {
        if (token) setToken(token);
        const me = await fetchMe();
        if (!me) {
          clearToken();
          router.replace("/login?error=google_failed");
          return;
        }
        setUser(me);
        router.replace(dest);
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
