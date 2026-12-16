import type { Response } from "express";

/** Shared across wpseemol + locate (both call the same API origin). */
export const SESSION_COOKIE = "wpseemol_session";

const SESSION_MAX_AGE_SEC = 30 * 24 * 60 * 60;

function cookieSecure(): boolean {
  return (
    process.env.NODE_ENV === "production" ||
    process.env.APP_ENV === "pro" ||
    process.env.APP_ENV === "production"
  );
}

/** Attach session cookie so other frontends on the same API can authenticate. */
export function setSessionCookie(res: Response, token: string) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    `Max-Age=${SESSION_MAX_AGE_SEC}`,
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (cookieSecure()) parts.push("Secure");
  res.append("Set-Cookie", parts.join("; "));
}

export function clearSessionCookie(res: Response) {
  const parts = [
    `${SESSION_COOKIE}=`,
    "Path=/",
    "Max-Age=0",
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (cookieSecure()) parts.push("Secure");
  res.append("Set-Cookie", parts.join("; "));
}

export function readSessionCookie(
  cookieHeader: string | undefined,
): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [rawKey, ...rest] = part.trim().split("=");
    if (rawKey === SESSION_COOKIE) {
      const value = rest.join("=").trim();
      if (!value) return null;
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}
