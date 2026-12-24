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
  const [inviteState, setInviteState] = useState<{
    forToken: string;
    from: AuthUser | null;
    email: string;
    acceptedAt: string | null;
    error: string;
  } | null>(null);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void apiFetch<{
      invite: { email: string; from: AuthUser; acceptedAt: string | null };
    }>(`/v1/tictactoe/invites/${encodeURIComponent(token)}`)
      .then((d) => {
        if (cancelled) return;
        setInviteState({
          forToken: token,
          from: d.invite.from,
          email: d.invite.email,
          acceptedAt: d.invite.acceptedAt,
          error: "",
        });
      })
      .catch((e) => {
        if (cancelled) return;
        setInviteState({
          forToken: token,
          from: null,
          email: "",
          acceptedAt: null,
          error: e instanceof Error ? e.message : "Invalid invite",
        });
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const inviteLoaded = inviteState?.forToken === token;
  const from = inviteLoaded ? inviteState.from : null;
  const email = inviteLoaded ? inviteState.email : "";
  const acceptedAt = inviteLoaded ? inviteState.acceptedAt : null;
  const error = actionError || (inviteLoaded ? inviteState.error : "");

  async function accept() {
    setBusy(true);
    setActionError("");
    try {
      await refresh();
      const data = await apiFetch<{ game?: GameDto; gameId?: string }>(
        `/v1/tictactoe/invites/${encodeURIComponent(token)}/accept`,
        { method: "POST" },
      );
      const targetId = data.game?.id || data.gameId;
      if (!targetId) throw new Error("Invited game could not be opened.");
      router.push(`/game/${targetId}`);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not accept");
    } finally {
      setBusy(false);
    }
  }

  if (loading || !inviteLoaded) {
    return <p className="p-8 font-mono text-sm text-muted">Loading…</p>;
  }

  const validInvite = Boolean(from);

  return (
    <div className="shell py-16 text-center">
      <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
        invite
      </p>
      <h1 className="mt-2 font-display text-4xl font-bold">
        {validInvite ? "You're invited" : "Invite unavailable"}
      </h1>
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
      {error ? (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {!validInvite ? (
        <FlairButton href="/play/online" variant="ghost" className="mt-8">
          Back to Online PvP
        </FlairButton>
      ) : !user ? (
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
          {busy ? "Joining…" : acceptedAt ? "Open match" : "Accept & play"}
        </FlairButton>
      )}

      <InlineAd pool={["responsive", "box"]} className="mt-10" />
    </div>
  );
}
