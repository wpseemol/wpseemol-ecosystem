import { cookies } from "next/headers";
import { nanoid } from "nanoid";
import { prisma } from "./db";

export const PLAYER_COOKIE = "sudoku_player_id";

const GUEST_NAMES = [
  "Puzzle Fox",
  "Grid Owl",
  "Ink Raven",
  "Signal Wren",
  "Nimble Panda",
  "Quiet Lynx",
  "Bright Koi",
  "Steady Crane",
];

function randomGuestName() {
  const base = GUEST_NAMES[Math.floor(Math.random() * GUEST_NAMES.length)];
  return `${base} ${nanoid(4)}`;
}

/** Ensure a user exists for this browser (cookie). Creates guest if needed. */
export async function ensurePlayer() {
  const jar = await cookies();
  const existing = jar.get(PLAYER_COOKIE)?.value;

  if (existing) {
    const user = await prisma.user.findUnique({ where: { id: existing } });
    if (user) return user;
  }

  const user = await prisma.user.create({
    data: {
      displayName: randomGuestName(),
      avatarUrl: null,
    },
  });

  jar.set(PLAYER_COOKIE, user.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  });

  return user;
}

export async function getPlayerOrNull() {
  const jar = await cookies();
  const id = jar.get(PLAYER_COOKIE)?.value;
  if (!id) return null;
  return prisma.user.findUnique({ where: { id } });
}
