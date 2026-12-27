import { formatCoord } from "./geocode";
import { encodePin } from "./pin-code";
import { locateSiteUrl } from "./site";

export type ShareTarget = {
  lat: number;
  lng: number;
  address?: string | null;
  postcode?: string | null;
  /** Saved place: "Home", "My school"… */
  name?: string | null;
  landmark?: string | null;
  /** Public /p/<slug> link of a shared saved place */
  shareUrl?: string | null;
  /** Send the public cover photo: a Photo link in the text + the file on native share. */
  shareImage?: boolean;
};

export function googleMapsUrl(lat: number, lng: number) {
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function directionsUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

/**
 * Short branded Locate link for any spot — `/p/<slug>` for a shared saved
 * place, otherwise `/at/<code>`. It is the first link in the message, so chat
 * apps show the Locate preview card instead of a bare google.com one.
 */
export function locatePinUrl(t: ShareTarget) {
  if (t.shareUrl) return t.shareUrl;
  return new URL(`/at/${encodePin(t.lat, t.lng)}`, locateSiteUrl()).toString();
}

/** Absolute URL of the shared place's public cover photo (`/p/<slug>/photo`). */
export function sharePhotoUrl(t: ShareTarget): string | null {
  if (!t.shareUrl || !t.shareImage) return null;
  return `${t.shareUrl.replace(/\/$/, "")}/photo`;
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
  if (t.postcode?.trim()) lines.push(`Postcode: ${t.postcode.trim()}`);
  if (t.address?.trim()) lines.push(`Address: ${t.address.trim()}`);
  lines.push(`Coordinates: ${formatCoord(t.lat)}, ${formatCoord(t.lng)}`);
  lines.push("");
  lines.push(`View pin: ${locatePinUrl(t)}`);
  const photo = sharePhotoUrl(t);
  if (photo) lines.push(`Photo: ${photo}`);
  lines.push(`Directions: ${directionsUrl(t.lat, t.lng)}`);
  lines.push("");
  lines.push("Shared with Locate by wpseemol");
  return lines.join("\n");
}
