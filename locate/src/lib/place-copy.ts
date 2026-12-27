import { formatCoord } from "./geocode";

export type CopyableLocation = {
  name?: string | null;
  landmark?: string | null;
  address?: string | null;
  postcode?: string | null;
  lat: number;
  lng: number;
};

/** Full text for Copy all — name, landmark, postcode, saved address, pin. */
export function locationCopyAll(place: CopyableLocation): string {
  const lines: string[] = [];
  if (place.name?.trim()) lines.push(place.name.trim());
  if (place.landmark?.trim()) lines.push(`Landmark: ${place.landmark.trim()}`);
  if (place.postcode?.trim()) lines.push(`Postcode: ${place.postcode.trim()}`);
  if (place.address?.trim()) lines.push(place.address.trim());
  lines.push(
    `Coordinates: ${formatCoord(place.lat)}, ${formatCoord(place.lng)}`,
  );
  return lines.join("\n");
}

/** Split a checkout “Copy all” block into labelled rows when it uses `Label: value`. */
export function checkoutCopyRows(
  block: string,
): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  for (const line of block.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const split = trimmed.indexOf(": ");
    if (split > 0 && split < 40) {
      rows.push({
        label: trimmed.slice(0, split),
        value: trimmed.slice(split + 2),
      });
    } else {
      rows.push({ label: "Address", value: trimmed });
    }
  }
  return rows;
}
