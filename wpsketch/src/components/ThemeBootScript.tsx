"use client";

/**
 * Inline theme script that runs from the server HTML before first paint.
 * React 19 warns about executable <script> tags it renders in the browser, so on the client
 * the same tag is typed `text/plain` (never re-run); the attribute mismatch is suppressed.
 */
export function ThemeBootScript({ code }: { code: string }) {
  return (
    <script
      suppressHydrationWarning
      type={typeof window === "undefined" ? undefined : "text/plain"}
      dangerouslySetInnerHTML={{ __html: code }}
    />
  );
}
