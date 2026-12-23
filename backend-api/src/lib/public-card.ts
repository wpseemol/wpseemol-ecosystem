import type { User } from "@prisma/client";
import { isoDate } from "@/lib/session";

type CardFields = Pick<
  User,
  | "id"
  | "name"
  | "firstName"
  | "middleName"
  | "lastName"
  | "username"
  | "imageUrl"
  | "googleImageUrl"
>;

/**
 * What one user may see about another — never email, phone, social links,
 * role or account state. Use `publicUser` only for the signed-in user's own data.
 */
export function personCard(u: CardFields) {
  return {
    id: u.id,
    name: u.name,
    firstName: u.firstName,
    middleName: u.middleName,
    lastName: u.lastName,
    username: u.username,
    image: u.imageUrl || u.googleImageUrl || null,
    imageUrl: u.imageUrl,
    googleImageUrl: u.googleImageUrl,
  };
}

/** Prisma `select` matching `personCard`. */
export const personCardSelect = {
  id: true,
  name: true,
  firstName: true,
  middleName: true,
  lastName: true,
  username: true,
  imageUrl: true,
  googleImageUrl: true,
} as const;

type ProfileFields = CardFields &
  Pick<User, "email" | "emailPublic" | "phone" | "phonePublic" | "birthDate" | "birthDatePublic" | "createdAt">;

/**
 * Another user's profile page: the card plus only the contact details the
 * owner made public. Email, phone and birthday are hidden unless switched on.
 */
export function publicProfile(u: ProfileFields) {
  return {
    ...personCard(u),
    email: u.emailPublic ? u.email : null,
    phone: u.phonePublic ? u.phone : null,
    birthDate: u.birthDatePublic ? isoDate(u.birthDate) : null,
    joinedAt: u.createdAt,
  };
}
