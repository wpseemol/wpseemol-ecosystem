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
  disabledAt: Date | null;
  /** Custom image if set, otherwise Google (Gmail) image */
  image: string | null;
  googleImageUrl: string | null;
  imageUrl: string | null;
  whatsapp: string | null;
  socialLinks: SocialLinks;
  emailPublic: boolean;
  phone: string | null;
  phonePublic: boolean;
  /** YYYY-MM-DD */
  birthDate: string | null;
  birthDatePublic: boolean;
  createdAt: Date;
};

/** DATE column → "YYYY-MM-DD" (stored at UTC midnight, so no timezone shift). */
export function isoDate(d: Date | null | undefined): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

export const SOCIAL_KEYS = [
  "facebook",
  "instagram",
  "x",
  "linkedin",
  "github",
  "youtube",
  "tiktok",
  "website",
] as const;

export type SocialKey = (typeof SOCIAL_KEYS)[number];
export type SocialLinks = Partial<Record<SocialKey, string>>;

function readSocialLinks(raw: unknown): SocialLinks {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: SocialLinks = {};
  for (const key of SOCIAL_KEYS) {
    const v = (raw as Record<string, unknown>)[key];
    if (typeof v === "string" && v) out[key] = v;
  }
  return out;
}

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
    disabledAt: user.disabledAt,
    image: user.imageUrl || user.googleImageUrl || null,
    googleImageUrl: user.googleImageUrl,
    imageUrl: user.imageUrl,
    whatsapp: user.whatsapp,
    socialLinks: readSocialLinks(user.socialLinks),
    emailPublic: user.emailPublic,
    phone: user.phone,
    phonePublic: user.phonePublic,
    birthDate: isoDate(user.birthDate),
    birthDatePublic: user.birthDatePublic,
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

const ALL_LEVELS: AppLevel[] = [
  "wpseemol",
  "locate",
  "tictactoe",
  "admin",
  "social",
  "sudoku",
];

/**
 * Login once → sessions for every app (shared auth across tools).
 * Logout revokes all of the user's sessions.
 */
export async function createDualLoginSessions(opts: {
  userId: string;
  primaryLevel: AppLevel;
  ip?: string | null;
  userAgent?: string | null;
}): Promise<{
  primary: { session: Session; token: string };
  tokens: Record<AppLevel, string>;
}> {
  const primary = await createLoginSession({
    userId: opts.userId,
    level: opts.primaryLevel,
    ip: opts.ip,
    userAgent: opts.userAgent,
  });

  const tokens = {
    wpseemol: "",
    locate: "",
    tictactoe: "",
    admin: "",
    social: "",
    sudoku: "",
  } as Record<AppLevel, string>;
  tokens[opts.primaryLevel] = primary.token;

  for (const level of ALL_LEVELS) {
    if (level === opts.primaryLevel) continue;
    const secondary = await createLoginSession({
      userId: opts.userId,
      level,
      ip: opts.ip,
      userAgent: opts.userAgent,
    });
    tokens[level] = secondary.token;
  }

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
  if (session.user.disabledAt) return null;

  return session;
}
