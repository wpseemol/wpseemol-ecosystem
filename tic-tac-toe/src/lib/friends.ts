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
