import type { AppLevel } from "@prisma/client";
import type { Request, Response } from "express";

/** One cookie per app (same API) — login sets both; logout clears both. */
export const SESSION_COOKIES: Record<AppLevel, string> = {
  wpseemol: "wpseemol_session",
  locate: "locate_session",
};

const SESSION_MAX_AGE_SEC = 30 * 24 * 60 * 60;

function cookieSecure(): boolean {
  return (
    process.env.NODE_ENV === "production" ||
    process.env.APP_ENV === "pro" ||
    process.env.APP_ENV === "production"
  );
}

function cookieParts(name: string, value: string, maxAge: number): string {
  const parts = [
    `${name}=${value}`,
    "Path=/",
    `Max-Age=${maxAge}`,
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (cookieSecure()) parts.push("Secure");
  return parts.join("; ");
}

export function setSessionCookie(
  res: Response,
  token: string,
  level: AppLevel,
) {
  res.append(
    "Set-Cookie",
    cookieParts(
      SESSION_COOKIES[level],
      encodeURIComponent(token),
      SESSION_MAX_AGE_SEC,
    ),
  );
}

/** Set both app cookies so one Google login covers every tool. */
export function setBothSessionCookies(
  res: Response,
  tokens: { wpseemol: string; locate: string },
) {
  setSessionCookie(res, tokens.wpseemol, "wpseemol");
  setSessionCookie(res, tokens.locate, "locate");
}

export function clearSessionCookie(res: Response, level: AppLevel) {
  const name = SESSION_COOKIES[level];
  const parts = [
    `${name}=`,
    "Path=/",
    "Max-Age=0",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (cookieSecure()) parts.push("Secure");
  res.append("Set-Cookie", parts.join("; "));
}

/** Logout from any tool signs out every tool. */
export function clearAllSessionCookies(res: Response) {
  clearSessionCookie(res, "wpseemol");
  clearSessionCookie(res, "locate");
}

export function readCookie(
  cookieHeader: string | undefined,
  name: string,
): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [rawKey, ...rest] = part.trim().split("=");
    if (rawKey === name) {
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

export function readSessionCookieForLevel(
  cookieHeader: string | undefined,
  level: AppLevel,
): string | null {
  return readCookie(cookieHeader, SESSION_COOKIES[level]);
}

function originHost(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

/** Resolve which app is calling from Origin / Referer / optional header. */
export function appLevelFromRequest(req: Request): AppLevel {
  const header = req.header("x-app-level");
  if (header === "locate" || header === "wpseemol") return header;

  const locateBase = (
    process.env.FRONTEND_LOCATE_URL?.trim() || "http://localhost:3001"
  ).replace(/\/+$/, "");
  const wpseemolBase = (
    process.env.FRONTEND_WPSEEMOL_URL?.trim() ||
    process.env.FRONTEND_URL?.trim() ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");

  const origin =
    originHost(req.header("origin") || undefined) ||
    originHost(req.header("referer") || undefined);

  if (origin && origin === originHost(locateBase)) return "locate";
  if (origin && origin === originHost(wpseemolBase)) return "wpseemol";

  // Prod hosts fallback
  if (origin?.includes("locate.")) return "locate";
  return "wpseemol";
}
