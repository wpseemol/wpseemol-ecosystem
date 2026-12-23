import { z } from "zod";

/**
 * App roles — add new values here + in Prisma `UserRole` enum when needed.
 * DB + API stay in sync via this list.
 */
export const USER_ROLES = ["user", "admin"] as const;

export type AppUserRole = (typeof USER_ROLES)[number];

export const userRoleSchema = z.enum(USER_ROLES);

export const DEFAULT_USER_ROLE: AppUserRole = "user";

/** Lowercased emails from ADMIN_EMAILS (comma-separated). */
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * ADMIN_EMAILS is the only source of admin access — the DB `role` column just
 * mirrors it (synced on Google sign-in + seed). Empty list = nobody is admin.
 */
export function isAdminEmail(email: string): boolean {
  return adminEmails().includes(email.trim().toLowerCase());
}

export function roleForEmail(email: string): AppUserRole {
  return isAdminEmail(email) ? "admin" : DEFAULT_USER_ROLE;
}

export function isAdmin(role: string): boolean {
  return role === "admin";
}
