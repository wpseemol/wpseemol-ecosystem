import type { AppLevel } from "@prisma/client";
import type { Request, Response } from "express";

/** One cookie per app (same API) — login sets all; logout clears all. */
export const SESSION_COOKIES: Record<AppLevel, string> = {
  wpseemol: "wpseemol_session",
  locate: "locate_session",
  tictactoe: "tictactoe_session",
  admin: "admin_session",
  social: "social_session",
  sudoku: "sudoku_session",
};

export type AppSessionTokens = Record<AppLevel, string>;

const SESSION_MAX_AGE_SEC = 30 * 24 * 60 * 60;

const ALL_LEVELS: AppLevel[] = [
  "wpseemol",
  "locate",
  "tictactoe",
  "admin",
  "social",
  "sudoku",
];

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

/** Set cookies for every tool so one Google login covers the ecosystem. */
export function setAllSessionCookies(res: Response, tokens: AppSessionTokens) {
  for (const level of ALL_LEVELS) {
    setSessionCookie(res, tokens[level], level);
  }
}

/** @deprecated use setAllSessionCookies */
export function setBothSessionCookies(
  res: Response,
  tokens: Partial<AppSessionTokens> & { wpseemol: string; locate: string },
) {
  setAllSessionCookies(res, {
    wpseemol: tokens.wpseemol,
    locate: tokens.locate,
    tictactoe: tokens.tictactoe || tokens.wpseemol,
    admin: tokens.admin || tokens.wpseemol,
    social: tokens.social || tokens.wpseemol,
    sudoku: tokens.sudoku || tokens.wpseemol,
  });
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
  for (const level of ALL_LEVELS) {
    clearSessionCookie(res, level);
  }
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
  if (
    header === "locate" ||
    header === "wpseemol" ||
    header === "tictactoe" ||
    header === "admin" ||
    header === "social" ||
    header === "sudoku"
  ) {
    return header;
  }

  const locateBase = (
    process.env.FRONTEND_LOCATE_URL?.trim() || "http://localhost:3001"
  ).replace(/\/+$/, "");
  const wpseemolBase = (
    process.env.FRONTEND_WPSEEMOL_URL?.trim() ||
    process.env.FRONTEND_URL?.trim() ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");
  const tttBase = (
    process.env.FRONTEND_TICTACTOE_URL?.trim() || "http://localhost:3002"
  ).replace(/\/+$/, "");
  const adminBase = (
    process.env.FRONTEND_ADMIN_URL?.trim() || "http://localhost:3003"
  ).replace(/\/+$/, "");
  const socialBase = (
    process.env.FRONTEND_SOCIAL_URL?.trim() || "http://localhost:3004"
  ).replace(/\/+$/, "");
  const sudokuBase = (
    process.env.FRONTEND_SUDOKU_URL?.trim() || "http://localhost:3006"
  ).replace(/\/+$/, "");

  const origin =
    originHost(req.header("origin") || undefined) ||
    originHost(req.header("referer") || undefined);

  if (origin && origin === originHost(locateBase)) return "locate";
  if (origin && origin === originHost(tttBase)) return "tictactoe";
  if (origin && origin === originHost(adminBase)) return "admin";
  if (origin && origin === originHost(socialBase)) return "social";
  if (origin && origin === originHost(sudokuBase)) return "sudoku";
  if (origin && origin === originHost(wpseemolBase)) return "wpseemol";

  if (origin?.includes("locate.")) return "locate";
  if (origin?.includes("tictactoe.")) return "tictactoe";
  if (origin?.includes("admin.")) return "admin";
  if (origin?.includes("social.")) return "social";
  if (origin?.includes("sudoku.")) return "sudoku";
  return "wpseemol";
}
