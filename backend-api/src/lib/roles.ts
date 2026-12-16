import { z } from "zod";

/**
 * App roles — add new values here + in Prisma `UserRole` enum when needed.
 * DB + API stay in sync via this list.
 */
export const USER_ROLES = ["user", "admin"] as const;

export type AppUserRole = (typeof USER_ROLES)[number];

export const userRoleSchema = z.enum(USER_ROLES);

export const DEFAULT_USER_ROLE: AppUserRole = "user";

/** Comma-separated emails in ADMIN_EMAILS become admin on signup/login. */
export function roleForEmail(email: string): AppUserRole {
  const raw = process.env.ADMIN_EMAILS || "";
  const admins = raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (admins.includes(email.trim().toLowerCase())) return "admin";
  return DEFAULT_USER_ROLE;
}

export function isAdmin(role: string): boolean {
  return role === "admin";
}
