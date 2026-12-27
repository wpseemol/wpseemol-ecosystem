import type { Prisma, SavedPlacePhoto, User } from "@prisma/client";
import type { z } from "zod";
import { prisma } from "@/db";
import type { AuthedRequest } from "@/middleware/auth";

export const MAX_PHOTOS_PER_PLACE = 6;

type PersonFields = Pick<
  User,
  "id" | "name" | "firstName" | "lastName" | "username" | "imageUrl" | "googleImageUrl"
>;

export const personSelect = {
  id: true,
  name: true,
  firstName: true,
  lastName: true,
  username: true,
  imageUrl: true,
  googleImageUrl: true,
} satisfies Prisma.UserSelect;

/** Minimal card for another user — never email or contact details. */
export function personView(u: PersonFields) {
  const full = [u.firstName, u.lastName].filter(Boolean).join(" ").trim();
  return {
    id: u.id,
    name: full || u.name?.trim() || u.username || "wpseemol user",
    username: u.username,
    image: u.imageUrl || u.googleImageUrl || null,
  };
}

export function firstName(u: Pick<User, "name" | "firstName" | "username">) {
  return (
    u.firstName?.trim() || u.name?.trim().split(/\s+/)[0] || u.username || null
  );
}

export function photoView(p: SavedPlacePhoto) {
  return { id: p.id, url: p.url, width: p.width, height: p.height, bytes: p.bytes };
}

const photosOrder = { orderBy: { position: "asc" } } as const;

export const ownerInclude = {
  photos: photosOrder,
  friendShares: {
    orderBy: { createdAt: "desc" },
    include: { toUser: { select: personSelect } },
  },
} satisfies Prisma.SavedPlaceInclude;

type OwnedPlace = Prisma.SavedPlaceGetPayload<{ include: typeof ownerInclude }>;

export function ownerView(p: OwnedPlace) {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    landmark: p.landmark,
    address: p.address,
    postcode: p.postcode,
    lat: p.lat,
    lng: p.lng,
    accuracyM: p.accuracyM,
    shareSlug: p.shareSlug,
    photosPublic: p.photosPublic,
    photos: p.photos.map(photoView),
    sharedWith: p.friendShares.map((s) => ({
      shareId: s.id,
      user: personView(s.toUser),
      showPhotos: s.showPhotos,
      seenAt: s.seenAt,
      createdAt: s.createdAt,
    })),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export const publicInclude = {
  photos: photosOrder,
  user: {
    select: {
      name: true,
      firstName: true,
      username: true,
      imageUrl: true,
      googleImageUrl: true,
      disabledAt: true,
    },
  },
} satisfies Prisma.SavedPlaceInclude;

type PublicPlace = Prisma.SavedPlaceGetPayload<{ include: typeof publicInclude }>;

/** What anyone with the share link sees — photos only when the owner allows it. */
export function sharedView(p: PublicPlace) {
  return {
    name: p.name,
    category: p.category,
    landmark: p.landmark,
    address: p.address,
    postcode: p.postcode,
    lat: p.lat,
    lng: p.lng,
    accuracyM: p.accuracyM,
    updatedAt: p.updatedAt,
    photos: p.photosPublic ? p.photos.map(photoView) : [],
    sharedBy: {
      name: firstName(p.user),
      image: p.user.imageUrl || p.user.googleImageUrl || null,
    },
  };
}

export const inboxInclude = {
  fromUser: { select: { ...personSelect, disabledAt: true } },
  place: { include: { photos: photosOrder } },
} satisfies Prisma.PlaceShareInclude;

type InboxShare = Prisma.PlaceShareGetPayload<{ include: typeof inboxInclude }>;

/** A place another user sent me. */
export function inboxView(s: InboxShare) {
  const p = s.place;
  return {
    shareId: s.id,
    from: personView(s.fromUser),
    note: s.note,
    seenAt: s.seenAt,
    sentAt: s.updatedAt,
    place: {
      name: p.name,
      category: p.category,
      landmark: p.landmark,
      address: p.address,
      postcode: p.postcode,
      lat: p.lat,
      lng: p.lng,
      accuracyM: p.accuracyM,
      shareSlug: p.shareSlug,
      updatedAt: p.updatedAt,
      photos: s.showPhotos ? p.photos.map(photoView) : [],
    },
  };
}

export async function findOwnedPlace(req: AuthedRequest, id = req.params.id) {
  return prisma.savedPlace.findFirst({
    where: { id: String(id), userId: req.auth!.user.id },
  });
}

export async function loadOwnerView(placeId: string) {
  const place = await prisma.savedPlace.findUniqueOrThrow({
    where: { id: placeId },
    include: ownerInclude,
  });
  return ownerView(place);
}

export function validationError(
  res: { status: (n: number) => { json: (b: unknown) => void } },
  err: z.ZodError,
) {
  res.status(400).json({
    ok: false,
    error: err.issues[0]?.message || "Validation failed.",
    issues: err.flatten().fieldErrors,
  });
}
