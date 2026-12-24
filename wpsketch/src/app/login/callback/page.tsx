"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";
import { clearToken, fetchMe, setToken } from "@/lib/auth";

function CallbackInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { refresh } = useAuth();

  useEffect(() => {
    const token = params.get("token");
    const error = params.get("error");
    if (error) {
      router.replace(`/login?error=${encodeURIComponent(error)}`);
      return;
    }

    // Keep the session token out of the address bar and history.
    try {
      window.history.replaceState({}, "", window.location.pathname);
    } catch {
      // ignore
    }

    void (async () => {
      if (token) setToken(token);
      const me = await fetchMe();
      if (!me) {
        clearToken();
        router.replace("/login?error=google_failed");
        return;
      }
      await refresh();
      router.replace("/");
    })();
  }, [params, router, refresh]);

  return <p className="text-sm text-body">Finishing Google sign-in…</p>;
}

export default function LoginCallbackPage() {
  return (
    <Suspense fallback={<p className="text-sm text-body">Finishing Google sign-in…</p>}>
      <CallbackInner />
    </Suspense>
  );
}
