import packagesData from "@/data/packages.json";
import {
  detectCurrency,
  formatMoney,
  type PriceCurrency,
} from "@/lib/locale-currency";

export type DevPackage = {
  slug: string;
  name: string;
  priceUsd: number | null;
  priceBdt: number | null;
  custom: boolean;
  tagline: string;
  includes: string[];
  cta: string;
  href: string;
};

export function getPackages(): DevPackage[] {
  return packagesData.packages as DevPackage[];
}

export function packagePriceLabel(
  pkg: DevPackage,
  currency: PriceCurrency = detectCurrency(),
): string {
  const amount = currency === "BDT" ? pkg.priceBdt : pkg.priceUsd;
  return formatMoney(amount, currency, { custom: pkg.custom });
}

export { detectCurrency, formatMoney };
export type { PriceCurrency };
