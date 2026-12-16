/** Frontend URLs shown on public API landing + health. */
export function publicRedirects() {
  const wpseemol =
    process.env.FRONTEND_WPSEEMOL_URL?.trim() ||
    process.env.FRONTEND_URL?.trim() ||
    "https://www.wpseemol.site";
  const locate =
    process.env.FRONTEND_LOCATE_URL?.trim() || "https://locate.wpseemol.site";

  return {
    wpseemol,
    locate,
    health: "/v1/health",
  } as const;
}
