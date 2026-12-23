"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { FlairButton } from "@/components/FlairButton";
import { InlineAd } from "@/components/InlineAd";
import { apiFetch, displayName, type AuthUser } from "@/lib/auth";
import type { GameDto } from "@/lib/ttt";

export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const { user, loading, refresh } = useAuth();
  const router = useRouter();
  const [from, setFrom] = useState<AuthUser | null>(null);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void apiFetch<{
      invite: { email: string; from: AuthUser; acceptedAt: string | null };
    }>(`/v1/tictactoe/invites/${token}`)
      .then((d) => {
        setFrom(d.invite.from);
        setEmail(d.invite.email);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Invalid invite"));
  }, [token]);

  async function accept() {
    setBusy(true);
    setError("");
    try {
      await refresh();
      const data = await apiFetch<{ game: GameDto }>(
        `/v1/tictactoe/invites/${token}/accept`,
        { method: "POST" },
      );
      router.push(`/game/${data.game.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not accept");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <p className="p-8 font-mono text-sm text-muted">Loading…</p>;
  }

  return (
    <div className="shell py-16 text-center">
      <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
        invite
      </p>
      <h1 className="mt-2 font-display text-4xl font-bold">You&apos;re invited</h1>
      {from ? (
        <p className="mt-3 text-muted">
          <span className="text-body">{displayName(from)}</span> wants to play
          tic-tac-toe
          {email ? (
            <>
              {" "}
              with <span className="font-mono text-brand-ink">{email}</span>
            </>
          ) : null}
          .
        </p>
      ) : null}
      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}

      {!user ? (
        <FlairButton
          href={`/login?next=${encodeURIComponent(`/invite/${token}`)}`}
          variant="primary"
          className="mt-8"
          onClick={() => {
            try {
              sessionStorage.setItem("ttt_invite_return", `/invite/${token}`);
            } catch {
              // ignore
            }
          }}
        >
          Sign in to accept
        </FlairButton>
      ) : (
        <FlairButton
          variant="primary"
          className="mt-8"
          disabled={busy}
          onClick={() => void accept()}
        >
          {busy ? "Joining…" : "Accept & play"}
        </FlairButton>
      )}

      <InlineAd pool={["responsive", "box"]} className="mt-10" />
    </div>
  );
}
