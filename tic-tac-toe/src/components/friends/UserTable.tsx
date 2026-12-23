"use client";

import { FlairButton } from "@/components/FlairButton";
import { UserAvatar } from "@/components/UserAvatar";
import { avatarSrc, displayName, type AuthUser } from "@/lib/auth";
import type { FriendshipLink } from "@/lib/friends";

export type UserTableAction = {
  label: string;
  variant?: "primary" | "ghost" | "stroke";
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
};

type Row = {
  key: string;
  user: AuthUser;
  meta?: string;
  badge?: string;
  actions?: UserTableAction[];
  /** Opens the player's profile when the name / photo is clicked */
  onOpen?: () => void;
};

type Props = {
  caption?: string;
  empty: string;
  rows: Row[];
};

function Badge({ children }: { children: string }) {
  const tone =
    children === "Friends" || children === "Accepted"
      ? "border-signal/40 bg-signal/10 text-signal"
      : children === "Incoming" || children === "Pending"
        ? "border-brand-400/40 bg-brand-500/10 text-brand-ink"
        : "border-line bg-surface text-muted";
  return (
    <span
      className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] ${tone}`}
    >
      {children}
    </span>
  );
}

function NameButton({ row, className = "" }: { row: Row; className?: string }) {
  if (!row.onOpen) {
    return <p className={`truncate font-semibold text-body ${className}`}>{displayName(row.user)}</p>;
  }
  return (
    <button
      type="button"
      onClick={row.onOpen}
      className={`block max-w-full truncate text-left font-semibold text-body transition-colors hover:text-brand-ink ${className}`}
    >
      {displayName(row.user)}
    </button>
  );
}

export function UserTable({ caption, empty, rows }: Props) {
  if (rows.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-line bg-elev/50 px-4 py-10 text-center text-sm text-muted">
        {empty}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-card border border-line bg-elev">
      {caption ? (
        <p className="border-b border-line px-4 py-2.5 font-mono text-2xs uppercase tracking-[0.14em] text-muted">
          {caption}
        </p>
      ) : null}

      {/* Mobile cards */}
      <ul className="divide-y divide-line md:hidden">
        {rows.map((row) => (
          <li key={row.key} className="flex items-center gap-3 px-4 py-3">
            <UserAvatar
              src={avatarSrc(row.user)}
              name={displayName(row.user)}
              size={40}
              className="border border-line"
            />
            <div className="min-w-0 flex-1">
              <NameButton row={row} className="text-sm" />
              {row.user.username ? (
                <p className="truncate font-mono text-2xs text-muted">
                  @{row.user.username}
                </p>
              ) : null}
              {row.badge ? (
                <div className="mt-1.5">
                  <Badge>{row.badge}</Badge>
                </div>
              ) : null}
            </div>
            <div className="flex shrink-0 flex-col gap-1.5">
              {(row.actions || []).map((a) =>
                a.href ? (
                  <FlairButton
                    key={a.label}
                    href={a.href}
                    variant={a.variant || "ghost"}
                    className="px-3! py-1.5! text-xs!"
                  >
                    {a.label}
                  </FlairButton>
                ) : (
                  <FlairButton
                    key={a.label}
                    type="button"
                    variant={a.variant || "ghost"}
                    className="px-3! py-1.5! text-xs!"
                    disabled={a.disabled}
                    onClick={a.onClick}
                  >
                    {a.label}
                  </FlairButton>
                ),
              )}
            </div>
          </li>
        ))}
      </ul>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-xl text-left text-sm">
          <thead className="border-b border-line bg-surface/80 font-mono text-2xs uppercase tracking-[0.12em] text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Player</th>
              <th className="px-4 py-3 font-medium">Username</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={row.key} className="transition-colors hover:bg-surface/60">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <UserAvatar
                      src={avatarSrc(row.user)}
                      name={displayName(row.user)}
                      size={36}
                      className="border border-line"
                    />
                    <div className="min-w-0">
                      <NameButton row={row} />
                      {row.user.username ? (
                        <p className="truncate font-mono text-2xs text-muted">
                          @{row.user.username}
                        </p>
                      ) : row.meta ? (
                        <p className="truncate text-xs text-muted">{row.meta}</p>
                      ) : null}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className="font-mono text-xs text-muted">
                    {row.user.username ? `@${row.user.username}` : "—"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {row.badge ? <Badge>{row.badge}</Badge> : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    {(row.actions || []).map((a) =>
                      a.href ? (
                        <FlairButton
                          key={a.label}
                          href={a.href}
                          variant={a.variant || "ghost"}
                          className="px-3! py-1.5! text-xs!"
                        >
                          {a.label}
                        </FlairButton>
                      ) : (
                        <FlairButton
                          key={a.label}
                          type="button"
                          variant={a.variant || "ghost"}
                          className="px-3! py-1.5! text-xs!"
                          disabled={a.disabled}
                          onClick={a.onClick}
                        >
                          {a.label}
                        </FlairButton>
                      ),
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function friendshipBadge(link: FriendshipLink | null): string | undefined {
  if (!link) return undefined;
  if (link.status === "accepted") return "Friends";
  if (link.status === "pending" && link.direction === "incoming") {
    return "Incoming";
  }
  if (link.status === "pending") return "Pending";
  return link.status;
}
