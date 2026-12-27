import { authFetch } from "./auth";
import type { PersonCard, PlaceCategory, PlacePhoto, SavedPlace } from "./places";

/** A place another user sent me ("Shared with me"). */
export type InboxShare = {
    shareId: string;
    from: PersonCard;
    note: string | null;
    seenAt: string | null;
    sentAt: string;
    place: {
        name: string;
        category: PlaceCategory;
        landmark: string | null;
        address: string | null;
        postcode: string | null;
        lat: number;
        lng: number;
        accuracyM: number | null;
        shareSlug: string | null;
        updatedAt: string;
        /** Empty unless the sender allowed photos for me. */
        photos: PlacePhoto[];
    };
};

export const INBOX_CHANGED_EVENT = "locate:inbox-changed";

export async function findPeople(
    q: string,
): Promise<{ friends: PersonCard[]; results: PersonCard[] }> {
    const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
    return authFetch(`/v1/locate/places/people${qs}`);
}

export async function sendPlace(
    placeId: string,
    input: { toUserId: string; showPhotos: boolean; note?: string | null },
): Promise<SavedPlace> {
    const data = await authFetch<{ place: SavedPlace }>(
        `/v1/locate/places/${placeId}/send`,
        { method: "POST", body: JSON.stringify(input) },
    );
    return data.place;
}

export async function setRecipientPhotos(
    placeId: string,
    shareId: string,
    showPhotos: boolean,
): Promise<SavedPlace> {
    const data = await authFetch<{ place: SavedPlace }>(
        `/v1/locate/places/${placeId}/send/${shareId}`,
        { method: "PATCH", body: JSON.stringify({ showPhotos }) },
    );
    return data.place;
}

export async function unsendPlace(
    placeId: string,
    shareId: string,
): Promise<SavedPlace> {
    const data = await authFetch<{ place: SavedPlace }>(
        `/v1/locate/places/${placeId}/send/${shareId}`,
        { method: "DELETE" },
    );
    return data.place;
}

export async function listInbox(): Promise<{ shares: InboxShare[]; unseen: number }> {
    return authFetch("/v1/locate/places/inbox");
}

export async function inboxUnseenCount(): Promise<number> {
    const data = await authFetch<{ unseen: number }>("/v1/locate/places/inbox/count");
    return data.unseen;
}

export async function markInboxSeen(): Promise<void> {
    await authFetch("/v1/locate/places/inbox/seen", { method: "POST" });
    window.dispatchEvent(new Event(INBOX_CHANGED_EVENT));
}

export async function removeFromInbox(shareId: string): Promise<void> {
    await authFetch(`/v1/locate/places/inbox/${shareId}`, { method: "DELETE" });
}
