const regionNames = (() => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" });
  } catch {
    return null;
  }
})();

/** "BD" → "Bangladesh"; "ZZ" (unknown / local) → "Unknown". */
export function countryName(code: string): string {
  if (!code || code === "ZZ") return "Unknown";
  try {
    return regionNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

/** "BD" → 🇧🇩 (regional indicator letters); unknown → 🌐. */
export function countryFlag(code: string): string {
  if (!/^[A-Z]{2}$/.test(code) || code === "ZZ") return "🌐";
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}
