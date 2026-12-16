import packagesData from "@/data/packages.json";

export type DevPackage = {
  slug: string;
  name: string;
  priceLabel: string;
  tagline: string;
  includes: string[];
  cta: string;
  href: string;
};

export function getPackages(): DevPackage[] {
  return packagesData.packages as DevPackage[];
}
