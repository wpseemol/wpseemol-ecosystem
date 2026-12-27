import { authFetch } from "./auth";

export const PLACE_CATEGORIES = [
    { id: "home", label: "Home" },
    { id: "school", label: "School" },
    { id: "work", label: "Work" },
    { id: "shop", label: "Shop" },
    { id: "other", label: "Other" },
] as const;

export type PlaceCategory = (typeof PLACE_CATEGORIES)[number]["id"];

export type PlacePhoto = {
    id: string;
    url: string;
    width: number;
    height: number;
    bytes: number;
};

/** Another wpseemol user — public card only. */
export type PersonCard = {
    id: string;
    name: string;
    username: string | null;
    image: string | null;
};

export type PlaceRecipient = {
    shareId: string;
    user: PersonCard;
    showPhotos: boolean;
    seenAt: string | null;
    createdAt: string;
};

export type SavedPlace = {
    id: string;
    name: string;
    category: PlaceCategory;
    landmark: string | null;
    address: string | null;
    postcode: string | null;
    lat: number;
    lng: number;
    accuracyM: number | null;
    shareSlug: string | null;
    /** Photos can be sent in chats and shown on a public link. */
    photosPublic: boolean;
    photos: PlacePhoto[];
    sharedWith: PlaceRecipient[];
    createdAt: string;
    updatedAt: string;
};

export type SharedPlace = {
    name: string;
    category: PlaceCategory;
    landmark: string | null;
    address: string | null;
    postcode: string | null;
    lat: number;
    lng: number;
    accuracyM: number | null;
    updatedAt: string;
    /** Empty unless the owner allowed photos on the link. */
    photos: PlacePhoto[];
    sharedBy: { name: string | null; image: string | null };
};

export type NewPlace = {
    name: string;
    category: PlaceCategory;
    landmark?: string | null;
    address?: string | null;
    postcode?: string | null;
    lat: number;
    lng: number;
    accuracyM?: number | null;
    photosPublic?: boolean;
};

export async function listPlaces(): Promise<SavedPlace[]> {
    const data = await authFetch<{ places: SavedPlace[] }>("/v1/locate/places");
    return data.places;
}

export async function createPlace(input: NewPlace): Promise<SavedPlace> {
    const data = await authFetch<{ place: SavedPlace }>("/v1/locate/places", {
        method: "POST",
        body: JSON.stringify(input),
    });
    return data.place;
}

export async function updatePlace(
    id: string,
    input: Partial<Omit<NewPlace, "accuracyM">>,
): Promise<SavedPlace> {
    const data = await authFetch<{ place: SavedPlace }>(`/v1/locate/places/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
    });
    return data.place;
}

export async function deletePlace(id: string): Promise<void> {
    await authFetch(`/v1/locate/places/${id}`, { method: "DELETE" });
}

export async function sharePlace(id: string): Promise<SavedPlace> {
    const data = await authFetch<{ place: SavedPlace }>(
        `/v1/locate/places/${id}/share`,
        { method: "POST" },
    );
    return data.place;
}

export async function unsharePlace(id: string): Promise<SavedPlace> {
    const data = await authFetch<{ place: SavedPlace }>(
        `/v1/locate/places/${id}/share`,
        { method: "DELETE" },
    );
    return data.place;
}
