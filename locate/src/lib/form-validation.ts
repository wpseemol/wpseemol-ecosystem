/**
 * Browser-side form checks — same rules, limits and messages as backend-api
 * `src/lib/validation.ts`. The API re-checks everything; this only gives fast,
 * friendly errors before sending.
 */

export const LIMITS = {
  placeName: 80,
  landmark: 300,
  address: 2000,
  postcode: 32,
  note: 200,
  namePart: 60,
  link: 300,
} as const;

const INVISIBLE =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;
const MARKUP = /[<>]/;

export function cleanText(value: string, { multiline = false } = {}): string {
  const s = value.normalize("NFC").replace(INVISIBLE, "");
  return (
    multiline
      ? s
          .replace(/\r\n?/g, "\n")
          .replace(/[^\S\n]+/g, " ")
          .replace(/\n{3,}/g, "\n\n")
      : s.replace(/\s+/g, " ")
  ).trim();
}

export type TextCheck = { value: string | null; error: string | null };

/** Cleans the text and returns the value to send, or the error to show. */
export function checkText(
  label: string,
  raw: string,
  max: number,
  { required = false, multiline = false } = {},
): TextCheck {
  const value = cleanText(raw, { multiline });
  if (!value) {
    return { value: null, error: required ? `${label} is required.` : null };
  }
  if (value.length > max) {
    return { value: null, error: `${label} can be at most ${max} characters.` };
  }
  if (MARKUP.test(value)) {
    return { value: null, error: `${label} can't contain < or >.` };
  }
  return { value, error: null };
}

export type PlaceFieldErrors = Partial<
  Record<"name" | "landmark" | "address" | "postcode", string>
>;

/** Name (required) + landmark + address + postcode — Save and Edit place forms. */
export function checkPlaceFields(input: {
  name: string;
  landmark: string;
  address: string;
  postcode?: string;
}) {
  const name = checkText("Name", input.name, LIMITS.placeName, {
    required: true,
  });
  const landmark = checkText("Landmark", input.landmark, LIMITS.landmark, {
    multiline: true,
  });
  const address = checkText("Address", input.address, LIMITS.address, {
    multiline: true,
  });
  const postcode = checkText("Postcode", input.postcode ?? "", LIMITS.postcode);
  const errors: PlaceFieldErrors = {};
  if (name.error) errors.name = name.error;
  if (landmark.error) errors.landmark = landmark.error;
  if (address.error) errors.address = address.error;
  if (postcode.error) errors.postcode = postcode.error;
  return {
    ok: Object.keys(errors).length === 0,
    errors,
    values: {
      name: name.value ?? "",
      landmark: landmark.value,
      address: address.value,
      postcode: postcode.value,
    },
  };
}

/** Pull a postcode out of a checkout “Copy all” block. */
export function postcodeFromCheckout(block: string): string {
  const line = block
    .split("\n")
    .map((s) => s.trim())
    .find((s) => /^postal code:/i.test(s));
  return line ? line.replace(/^postal code:\s*/i, "").trim() : "";
}

/** http(s) links only — blank is fine (optional field). */
export function linkError(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  if (s.length > LIMITS.link)
    return `Links can be at most ${LIMITS.link} characters.`;
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:"
      ? null
      : "Use a full link starting with https://";
  } catch {
    return "Use a full link starting with https://";
  }
}
