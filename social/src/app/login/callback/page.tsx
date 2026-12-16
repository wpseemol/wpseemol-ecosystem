"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { fetchMe, setToken } from "@/lib/auth";
import { useAuth } from "@/components/AuthProvider";

function CallbackInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { setUser } = useAuth();

  useEffect(() => {
    const token = params.get("token");
    const error = params.get("error");
    if (error) {
      router.replace(`/?error=${encodeURIComponent(error)}`);
      return;
    }
    if (!token) {
      router.replace("/");
      return;
    }
    setToken(token);
    void fetchMe().then((user) => {
      setUser(user);
      router.replace("/");
    });
  }, [params, router, setUser]);

  return <p className="muted">Signing in…</p>;
}

export default function LoginCallbackPage() {
  return (
    <Suspense fallback={<p className="muted">Signing in…</p>}>
      <CallbackInner />
    </Suspense>
  );
}
