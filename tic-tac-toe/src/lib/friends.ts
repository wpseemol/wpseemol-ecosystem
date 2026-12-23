import type { AuthUser } from "@/lib/auth";

export type FriendshipLink = {
  id: string;
  status: string;
  direction: "incoming" | "outgoing" | string;
};

export type FriendRow = FriendshipLink & {
  user: AuthUser;
  createdAt?: string;
};

export type SearchHit = {
  user: AuthUser;
  friendship: FriendshipLink | null;
};

export function relationLabel(link: FriendshipLink | null): string {
  if (!link) return "Add";
  if (link.status === "accepted") return "Friends";
  if (link.status === "pending" && link.direction === "incoming") {
    return "Accept";
  }
  if (link.status === "pending") return "Pending";
  return link.status;
}

export type Suggestion = {
  user: AuthUser;
  mutualCount: number;
  mutualPreview: AuthUser[];
};

export type AppNotification = {
  id: string;
  type: "friend_request" | "friend_accepted" | string;
  readAt: string | null;
  createdAt: string;
  actor: AuthUser | null;
  friendship: FriendshipLink | null;
};

export type PlayerProfile = {
  profile: AuthUser & {
    email: string | null;
    phone: string | null;
    birthDate: string | null;
    joinedAt: string;
  };
  friendCount: number;
  mutualCount: number;
  mutualPreview: AuthUser[];
  friendship: FriendshipLink | null;
  isMe: boolean;
};

export function mutualLabel(n: number): string {
  if (n <= 0) return "New on the arena";
  return `${n} mutual friend${n === 1 ? "" : "s"}`;
}

/** "1998-04-21" → "21 April 1998" (no timezone shift). */
export function formatBirthDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
