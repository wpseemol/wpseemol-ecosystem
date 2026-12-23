/**
 * Short pin codes for `/at/<code>`: lat/lng at 6 decimals (~10 cm) packed into
 * one base62 number — 10 chars, no database. Saved + shared places use `/p/<slug>`.
 */

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const BASE = BigInt(ALPHABET.length);
const SCALE = 1_000_000;
const LNG_SPAN = BigInt(360 * SCALE + 1);
const LAT_SPAN = BigInt(180 * SCALE + 1);
const MAX = LAT_SPAN * LNG_SPAN;

export const PIN_CODE_RE = /^[0-9A-Za-z]{1,11}$/;

export function encodePin(lat: number, lng: number): string {
  const latI = BigInt(Math.round((Math.min(90, Math.max(-90, lat)) + 90) * SCALE));
  const lngI = BigInt(Math.round((Math.min(180, Math.max(-180, lng)) + 180) * SCALE));
  let n = latI * LNG_SPAN + lngI;
  let out = "";
  do {
    out = ALPHABET[Number(n % BASE)] + out;
    n /= BASE;
  } while (n > BigInt(0));
  return out;
}

export function decodePin(code: string): { lat: number; lng: number } | null {
  if (!PIN_CODE_RE.test(code)) return null;
  let n = BigInt(0);
  for (const ch of code) n = n * BASE + BigInt(ALPHABET.indexOf(ch));
  if (n >= MAX) return null;
  const lat = Number(n / LNG_SPAN) / SCALE - 90;
  const lng = Number(n % LNG_SPAN) / SCALE - 180;
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}
