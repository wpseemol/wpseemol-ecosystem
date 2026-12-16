import { randomBytes } from "node:crypto";
import type { AppLevel, Session, User, UserRole } from "@prisma/client";
import { prisma } from "@/db";

const SESSION_DAYS = 30;

export function createSessionToken(): string {
  return randomBytes(32).toString("hex");
}

export function sessionExpiry(from = new Date()): Date {
  const d = new Date(from);
  d.setDate(d.getDate() + SESSION_DAYS);
  return d;
}

export type AuthUser = {
  id: string;
  email: string;
  name: string | null;
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
  username: string | null;
  role: UserRole;
  /** Custom image if set, otherwise Google (Gmail) image */
  image: string | null;
  googleImageUrl: string | null;
  imageUrl: string | null;
  createdAt: Date;
};

export function publicUser(user: User): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    firstName: user.firstName,
    middleName: user.middleName,
    lastName: user.lastName,
    username: user.username,
    role: user.role,
    image: user.imageUrl || user.googleImageUrl || null,
    googleImageUrl: user.googleImageUrl,
    imageUrl: user.imageUrl,
    createdAt: user.createdAt,
  };
}

export async function createLoginSession(opts: {
  userId: string;
  level: AppLevel;
  ip?: string | null;
  userAgent?: string | null;
}): Promise<{ session: Session; token: string }> {
  const token = createSessionToken();
  const [session] = await prisma.$transaction([
    prisma.session.create({
      data: {
        token,
        userId: opts.userId,
        level: opts.level,
        expiresAt: sessionExpiry(),
      },
    }),
    prisma.loginEvent.create({
      data: {
        userId: opts.userId,
        level: opts.level,
        ip: opts.ip || null,
        userAgent: opts.userAgent || null,
      },
    }),
  ]);

  return { session, token };
}

/**
 * Login once → sessions for both apps (shared auth for future tools too).
 * Logout revokes all of the user's sessions.
 */
export async function createDualLoginSessions(opts: {
  userId: string;
  primaryLevel: AppLevel;
  ip?: string | null;
  userAgent?: string | null;
}): Promise<{
  primary: { session: Session; token: string };
  tokens: { wpseemol: string; locate: string };
}> {
  const other: AppLevel =
    opts.primaryLevel === "locate" ? "wpseemol" : "locate";
  const primary = await createLoginSession({
    userId: opts.userId,
    level: opts.primaryLevel,
    ip: opts.ip,
    userAgent: opts.userAgent,
  });
  const secondary = await createLoginSession({
    userId: opts.userId,
    level: other,
    ip: opts.ip,
    userAgent: opts.userAgent,
  });

  const tokens =
    opts.primaryLevel === "locate"
      ? { locate: primary.token, wpseemol: secondary.token }
      : { wpseemol: primary.token, locate: secondary.token };

  return { primary, tokens };
}

/** End every live session for this user (shared logout across tools). */
export async function revokeAllUserSessions(userId: string): Promise<number> {
  const result = await prisma.session.updateMany({
    where: {
      userId,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    data: { revokedAt: new Date() },
  });
  return result.count;
}

export async function findSessionUser(token: string) {
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  });

  if (!session || session.revokedAt) return null;
  if (session.expiresAt.getTime() <= Date.now()) return null;

  return session;
}
