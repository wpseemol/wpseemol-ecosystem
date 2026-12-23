import type { User } from "@prisma/client";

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
