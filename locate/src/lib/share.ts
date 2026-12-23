import { formatCoord } from "./geocode";
import { locateSiteUrl } from "./site";

export type ShareTarget = {
    lat: number;
    lng: number;
    address?: string | null;
    /** Saved place: "Home", "My school"… */
    name?: string | null;
    landmark?: string | null;
    /** Public /p/<slug> link of a shared saved place */
    shareUrl?: string | null;
};

export function googleMapsUrl(lat: number, lng: number) {
    return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function directionsUrl(lat: number, lng: number) {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

/**
 * Branded Locate page for any spot. It is the first link in the message, so
 * chat apps show the Locate preview card instead of a bare google.com one.
 */
export function locatePinUrl(t: ShareTarget) {
    if (t.shareUrl) return t.shareUrl;
    const url = new URL("/at", locateSiteUrl());
    url.searchParams.set("ll", `${t.lat.toFixed(6)},${t.lng.toFixed(6)}`);
    if (t.address?.trim()) url.searchParams.set("a", t.address.trim().slice(0, 200));
    if (t.name?.trim()) url.searchParams.set("n", t.name.trim().slice(0, 80));
    if (t.landmark?.trim()) url.searchParams.set("l", t.landmark.trim().slice(0, 200));
    return url.toString();
}

export function shareTitle(t: ShareTarget) {
    return t.name?.trim() ? `Location: ${t.name.trim()}` : "My current location";
}

/**
 * Plain text only — emoji pre-filled through wa.me turn into "�" on
 * WhatsApp Web / desktop, so the message stays ASCII-safe punctuation.
 */
export function buildShareMessage(t: ShareTarget) {
    const lines = [shareTitle(t), ""];
    if (t.landmark?.trim()) lines.push(`Landmark: ${t.landmark.trim()}`);
    if (t.address?.trim()) lines.push(`Address: ${t.address.trim()}`);
    lines.push(`Coordinates: ${formatCoord(t.lat)}, ${formatCoord(t.lng)}`);
    lines.push("");
    lines.push(`View pin: ${locatePinUrl(t)}`);
    lines.push(`Directions: ${directionsUrl(t.lat, t.lng)}`);
    lines.push("");
    lines.push("Shared with Locate by wpseemol");
    return lines.join("\n");
}
