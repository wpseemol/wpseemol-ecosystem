/** Frontend URLs shown on public API landing + health. */
export function publicRedirects() {
  const wpseemol =
    process.env.FRONTEND_WPSEEMOL_URL?.trim() ||
    process.env.FRONTEND_URL?.trim() ||
    "https://www.wpseemol.site";
  const locate =
    process.env.FRONTEND_LOCATE_URL?.trim() || "https://locate.wpseemol.site";
  const tictactoe =
    process.env.FRONTEND_TICTACTOE_URL?.trim() ||
    "https://tictactoe.wpseemol.site";

  return {
    wpseemol,
    locate,
    tictactoe,
    health: "/v1/health",
  } as const;
}
