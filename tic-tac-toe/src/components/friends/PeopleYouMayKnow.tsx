"use client";

import { useCallback, useEffect, useState } from "react";
import { UserAvatar, avatarInitial } from "@/components/UserAvatar";
import { apiFetch, avatarSrc, displayName, type AuthUser } from "@/lib/auth";
import { mutualLabel, type Suggestion } from "@/lib/friends";
import { cn } from "@/lib/utils";

export function MutualAvatars({ users, size = 20 }: { users: AuthUser[]; size?: number }) {
  if (users.length === 0) return null;
  return (
    <span className="flex shrink-0 -space-x-1.5" aria-hidden>
      {users.slice(0, 3).map((u) => (
        <UserAvatar
          key={u.id}
          src={avatarSrc(u)}
          name={displayName(u)}
          size={size}
          className="ring-2 ring-elev"
        />
      ))}
    </span>
  );
}

/** Big square photo for cards — Google / custom image, or a branded initial tile. */
export function PlayerPhoto({ user, className }: { user: AuthUser; className?: string }) {
  const src = avatarSrc(user);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = Boolean(src && failedSrc === src);
  const name = displayName(user);
  if (src && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailedSrc(src)}
        className={cn("h-full w-full object-cover transition-transform duration-500 group-hover:scale-105", className)}
      />
    );
  }
  return (
    <span className={cn("player-photo-fallback relative grid h-full w-full place-items-center overflow-hidden", className)}>
      <span className="font-display text-6xl font-extrabold text-white/90">{avatarInitial(name)}</span>
      <span className="absolute top-3 left-4 font-display text-xl font-extrabold text-white/15" aria-hidden>X</span>
      <span className="absolute right-4 bottom-3 font-display text-xl font-extrabold text-white/15" aria-hidden>O</span>
    </span>
  );
}

type CardState = "idle" | "busy" | "sent" | "leaving";

function SuggestionCard({
  s,
  state,
  onAdd,
  onCancel,
  onRemove,
  onOpen,
}: {
  s: Suggestion;
  state: CardState;
  onAdd: () => void;
  onCancel: () => void;
  onRemove: () => void;
  onOpen: () => void;
}) {
  const name = displayName(s.user);
  return (
    <li
      className={cn(
        "people-card group flex flex-col overflow-hidden rounded-card border border-line bg-elev transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-400/40 hover:shadow-[0_18px_40px_-24px_var(--brand-500)]",
        state === "leaving" && "pointer-events-none scale-95 opacity-0",
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        className="relative block aspect-square w-full overflow-hidden bg-surface text-left"
        aria-label={`Open ${name}'s profile`}
      >
        <PlayerPhoto user={s.user} />
        {s.mutualCount > 0 ? (
          <span className="absolute top-2.5 left-2.5 rounded-full border border-white/15 bg-black/55 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-white backdrop-blur">
            {s.mutualCount} mutual
          </span>
        ) : null}
      </button>
      <div className="flex flex-1 flex-col gap-3 p-3 sm:p-3.5">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onOpen}
            className="block max-w-full truncate text-left font-display text-[15px] font-bold text-body transition-colors hover:text-brand-ink sm:text-base"
          >
            {name}
          </button>
          <p className="mt-1 flex min-h-5 items-center gap-1.5 text-xs text-muted">
            <MutualAvatars users={s.mutualPreview} size={18} />
            <span className="truncate">{mutualLabel(s.mutualCount)}</span>
          </p>
        </div>
        <div className="mt-auto grid min-w-0 gap-2">
          {state === "sent" ? (
            <>
              <p className="flex h-5 min-w-0 items-center justify-center gap-1 text-xs font-semibold text-signal">
                <svg viewBox="0 0 24 24" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden>
                  <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="truncate">Request sent</span>
              </p>
              <button
                type="button"
                onClick={onCancel}
                aria-label={`Cancel friend request to ${name}`}
                className="h-9 w-full min-w-0 truncate rounded-xl border border-line bg-surface px-2 text-sm font-semibold text-body transition-colors hover:border-danger/50 hover:text-danger"
              >
                <span className="hidden min-[400px]:inline">Undo request</span>
                <span className="min-[400px]:hidden">Undo</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onAdd}
              disabled={state === "busy"}
              className="h-9 w-full min-w-0 truncate rounded-xl bg-brand-500 px-2 text-sm font-semibold text-white transition-colors hover:bg-brand-600 disabled:opacity-60"
            >
              {state === "busy" ? "Sending…" : "Add friend"}
            </button>
          )}
          <button
            type="button"
            onClick={onRemove}
            disabled={state === "busy"}
            className="h-9 w-full min-w-0 truncate rounded-xl border border-line bg-transparent px-2 text-sm font-semibold text-muted transition-colors hover:bg-surface hover:text-body disabled:opacity-60"
          >
            Remove
          </button>
        </div>
      </div>
    </li>
  );
}

export function PeopleYouMayKnow({
  onOpenProfile,
  onChanged,
  refreshKey = 0,
}: {
  onOpenProfile: (userId: string) => void;
  onChanged?: () => void;
  refreshKey?: number;
}) {
  const [items, setItems] = useState<Suggestion[] | null>(null);
  const [state, setState] = useState<Record<string, CardState>>({});
  const [sentIds, setSentIds] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ suggestions: Suggestion[] }>("/v1/tictactoe/friends/suggestions?limit=24");
      setItems(data.suggestions);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load suggestions");
      setItems([]);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(id);
  }, [load, refreshKey]);

  const set = (id: string, v: CardState) => setState((prev) => ({ ...prev, [id]: v }));

  async function add(userId: string) {
    set(userId, "busy");
    try {
      const data = await apiFetch<{ friendship: { id: string }; accepted?: boolean }>("/v1/tictactoe/friends", {
        method: "POST",
        body: JSON.stringify({ userId }),
      });
      if (data.accepted) {
        leave(userId);
      } else {
        setSentIds((prev) => ({ ...prev, [userId]: data.friendship.id }));
        set(userId, "sent");
      }
      onChanged?.();
    } catch (e) {
      set(userId, "idle");
      setError(e instanceof Error ? e.message : "Could not send request");
    }
  }

  async function cancel(userId: string) {
    const id = sentIds[userId];
    if (!id) return;
    set(userId, "busy");
    try {
      await apiFetch(`/v1/tictactoe/friends/${encodeURIComponent(id)}`, { method: "DELETE" });
      set(userId, "idle");
      onChanged?.();
    } catch (e) {
      set(userId, "sent");
      setError(e instanceof Error ? e.message : "Could not cancel");
    }
  }

  function leave(userId: string) {
    set(userId, "leaving");
    window.setTimeout(() => setItems((prev) => prev?.filter((s) => s.user.id !== userId) ?? prev), 280);
  }

  async function remove(userId: string) {
    leave(userId);
    try {
      await apiFetch(`/v1/tictactoe/friends/suggestions/${encodeURIComponent(userId)}/dismiss`, { method: "POST" });
    } catch {
      /* hidden locally either way */
    }
  }

  return (
    <section aria-labelledby="pymk-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="pymk-heading" className="font-display text-xl font-semibold tracking-tight sm:text-2xl">
            People you may know
          </h2>
          <p className="mt-1 text-sm text-muted">Friends of your friends first — add them and challenge them online.</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="h-9 rounded-xl border border-line bg-elev px-3 font-mono text-2xs uppercase tracking-widest text-muted transition-colors hover:text-brand-ink"
        >
          Refresh
        </button>
      </div>

      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}

      {items === null ? (
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5" aria-hidden>
          {Array.from({ length: 5 }, (_, i) => (
            <li key={i} className="overflow-hidden rounded-card border border-line bg-elev">
              <div className="aspect-square animate-pulse bg-surface" />
              <div className="space-y-2 p-3">
                <div className="h-4 w-2/3 animate-pulse rounded bg-surface" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-surface" />
                <div className="h-9 animate-pulse rounded-xl bg-surface" />
              </div>
            </li>
          ))}
        </ul>
      ) : items.length === 0 ? (
        <div className="mt-5 rounded-card border border-dashed border-line bg-elev/50 px-4 py-10 text-center text-sm text-muted">
          No suggestions right now. Invite a friend by email from Play online.
        </div>
      ) : (
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
          {items.map((s) => (
            <SuggestionCard
              key={s.user.id}
              s={s}
              state={state[s.user.id] ?? "idle"}
              onAdd={() => void add(s.user.id)}
              onCancel={() => void cancel(s.user.id)}
              onRemove={() => void remove(s.user.id)}
              onOpen={() => onOpenProfile(s.user.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
