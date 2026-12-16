"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { setToken } from "@/lib/auth";

function CallbackInner() {
  const router = useRouter();
  const params = useSearchParams();

  useEffect(() => {
    const token = params.get("token");
    const error = params.get("error");
    if (error) {
      router.replace(`/login?error=${encodeURIComponent(error)}`);
      return;
    }
    if (token) {
      setToken(token);
      const stored =
        typeof sessionStorage !== "undefined"
          ? sessionStorage.getItem("ttt_invite_return")
          : null;
      if (stored) sessionStorage.removeItem("ttt_invite_return");
      const next = params.get("next") || stored || "/";
      router.replace(next);
      return;
    }
    router.replace("/login");
  }, [params, router]);

  return (
    <p className="px-4 py-20 text-center font-mono text-sm text-muted">
      Signing you in…
    </p>
  );
}

export default function LoginCallbackPage() {
  return (
    <Suspense>
      <CallbackInner />
    </Suspense>
  );
}
