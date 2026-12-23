import type { ImageSavePreset } from "@/components/ImageSaveForWebModal";
import { authFetch, uploadForm } from "./auth";
import type { UploadProgressHandler } from "./upload-with-progress";
import type { SavedPlace } from "./places";

export const MAX_PLACE_PHOTOS = 6;

/** Matches backend `place-images` (500 KB). Fixed 4:3 so every card lines up. */
export const PLACE_PHOTO_PRESET: ImageSavePreset = {
    title: "Place photo",
    aspect: 4 / 3,
    aspectLabel: "4:3",
    maxBytes: 500 * 1024,
    minEdge: 480,
    maxEdge: 1600,
    defaultWidth: 1280,
    defaultQuality: 82,
    simple: true,
    confirmLabel: "Use photo",
};

export async function uploadPlacePhoto(
    placeId: string,
    file: File,
    dims: { width: number; height: number },
    onProgress?: UploadProgressHandler,
): Promise<SavedPlace> {
    const form = new FormData();
    form.append("file", file);
    form.append("width", String(dims.width));
    form.append("height", String(dims.height));
    const data = await uploadForm<{ place: SavedPlace }>(
        `/v1/locate/places/${placeId}/photos`,
        form,
        onProgress,
    );
    return data.place;
}

export async function deletePlacePhoto(
    placeId: string,
    photoId: string,
): Promise<SavedPlace> {
    const data = await authFetch<{ place: SavedPlace }>(
        `/v1/locate/places/${placeId}/photos/${photoId}`,
        { method: "DELETE" },
    );
    return data.place;
}

/** First id becomes the cover photo. */
export async function reorderPlacePhotos(
    placeId: string,
    ids: string[],
): Promise<SavedPlace> {
    const data = await authFetch<{ place: SavedPlace }>(
        `/v1/locate/places/${placeId}/photos/order`,
        { method: "PUT", body: JSON.stringify({ ids }) },
    );
    return data.place;
}
