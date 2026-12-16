/**
 * Local pricing: Bangladesh visitors see BDT; everyone else sees USD.
 * Detects via timezone + language (no IP service required).
 */

export type PriceCurrency = "USD" | "BDT";

export function detectCurrency(): PriceCurrency {
  if (typeof window === "undefined") return "USD";
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (tz === "Asia/Dhaka") return "BDT";

    const langs = [
      ...(navigator.languages || []),
      navigator.language || "",
    ].map((l) => l.toLowerCase());

    if (
      langs.some(
        (l) =>
          l === "bn" ||
          l.startsWith("bn-") ||
          l.endsWith("-bd") ||
          l.includes("-bd"),
      )
    ) {
      return "BDT";
    }
  } catch {
    /* ignore */
  }
  return "USD";
}

export function formatMoney(
  amount: number | null | undefined,
  currency: PriceCurrency,
  opts?: { custom?: boolean; prefix?: string },
): string {
  if (opts?.custom || amount == null) {
    return currency === "BDT" ? "কাস্টম" : "Custom quote";
  }

  const prefix = opts?.prefix ?? "From ";
  if (currency === "BDT") {
    return `${prefix}৳${amount.toLocaleString("en-BD")}`;
  }
  return `${prefix}$${amount.toLocaleString("en-US")}`;
}
