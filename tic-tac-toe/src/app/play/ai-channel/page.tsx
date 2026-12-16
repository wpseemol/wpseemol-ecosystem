"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { FlairButton } from "@/components/FlairButton";
import { apiFetch, googleLoginUrl } from "@/lib/auth";
import type { GameDto } from "@/lib/ttt";

export default function AiChannelPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function join() {
    setBusy(true);
    setError("");
    try {
      const data = await apiFetch<{ ok: boolean; game: GameDto }>(
        "/v1/tictactoe/games",
        { method: "POST", body: JSON.stringify({ mode: "ai_channel" }) },
      );
      router.push(`/game/${data.game.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not join");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <p className="p-8 font-mono text-sm text-muted">Loading…</p>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-bold">AI channel</h1>
        <p className="mt-3 text-muted">Sign in to join a public AI table.</p>
        <FlairButton
          href={googleLoginUrl("tictactoe")}
          variant="primary"
          className="mt-8"
        >
          Sign in with Google
        </FlairButton>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
        mode / ai channel
      </p>
      <h1 className="mt-2 font-display text-4xl font-bold">AI channel</h1>
      <p className="mt-3 text-sm text-muted">
        Drop into a shared AI-hosted table — join an open seat or open a new one.
      </p>
      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
      <FlairButton
        variant="primary"
        className="mt-8"
        disabled={busy}
        onClick={() => void join()}
      >
        {busy ? "Joining…" : "Join AI channel"}
      </FlairButton>
    </div>
  );
}
