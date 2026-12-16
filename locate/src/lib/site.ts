/** Portfolio / main site — env so dev hits localhost, prod hits live. */
export function wpseemolSiteUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_WPSEEMOL_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, "");
  return process.env.NODE_ENV === "production"
    ? "https://www.wpseemol.site"
    : "http://localhost:3000";
}

export function locateSiteUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, "");
  return process.env.NODE_ENV === "production"
    ? "https://locate.wpseemol.site"
    : "http://localhost:3001";
}

export function wpseemolHostLabel(): string {
  try {
    return new URL(wpseemolSiteUrl()).hostname.replace(/^www\./, "");
  } catch {
    return "wpseemol.site";
  }
}
