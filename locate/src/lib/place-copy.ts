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

/** One-line full address for chat shares — never the whole checkout dump. */
export function fullShareAddress(address?: string | null): string | null {
  const block = address?.trim();
  if (!block) return null;
  const en = block.match(/^Full address \(EN\):\s*(.+)$/m);
  if (en?.[1]?.trim()) return en[1].trim();
  const bn = block.match(/^Full address \(BN\):\s*(.+)$/m);
  if (bn?.[1]?.trim()) return bn[1].trim();
  if (!block.includes("\n")) return block;
  const first = block
    .split("\n")
    .map((line) => line.trim())
    .find(Boolean);
  if (!first) return null;
  const split = first.indexOf(": ");
  return split > 0 && split < 40 ? first.slice(split + 2).trim() : first;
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
