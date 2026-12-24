"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";

function CallbackInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { loginWithToken } = useAuth();
  const token = params.get("token");
  const [failure, setFailure] = useState<string | null>(null);
  const message = !token
    ? "Missing token from Google callback."
    : (failure ?? "Finishing Google sign-in…");

  useEffect(() => {
    if (!token) {
      router.replace("/login?error=missing_code");
      return;
    }

    void (async () => {
      try {
        await loginWithToken(token);
        let next = "/account";
        try {
          const stored = sessionStorage.getItem("locate_login_next");
          sessionStorage.removeItem("locate_login_next");
          if (stored && stored.startsWith("/") && !stored.startsWith("//")) {
            next = stored;
          }
        } catch {
          // ignore
        }
        router.replace(next);
      } catch {
        setFailure("Could not complete sign-in.");
        router.replace("/login?error=google_failed");
      }
    })();
  }, [loginWithToken, token, router]);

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
