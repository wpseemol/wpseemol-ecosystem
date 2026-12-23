import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getUserProfile } from "@/lib/game-service";
import { ensurePlayer } from "@/lib/player";

export async function GET() {
  try {
    const user = await ensurePlayer();
    const profile = await getUserProfile(user.id);
    return NextResponse.json({ ok: true, ...profile });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { ok: false, error: "Failed to load profile" },
      { status: 500 },
    );
  }
}

const PatchBody = z.object({
  displayName: z
    .string()
    .transform((v) => v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "").trim())
    .pipe(
      z
        .string()
        .min(2)
        .max(40)
        .refine((v) => !/[<>]/.test(v), "Name can't contain < or >"),
    )
    .optional(),
  username: z
    .string()
    .trim()
    .min(2)
    .max(24)
    .regex(/^[a-zA-Z0-9_]+$/)
    .nullable()
    .optional(),
  avatarUrl: z
    .string()
    .trim()
    .max(2000)
    .url()
    .refine((v) => /^https?:\/\//i.test(v), "Use an http(s) image link")
    .nullable()
    .optional(),
});

export async function PATCH(req: Request) {
  try {
    const user = await ensurePlayer();
    const json = await req.json().catch(() => null);
    const parsed = PatchBody.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Invalid profile update", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    if (parsed.data.username) {
      const taken = await prisma.user.findFirst({
        where: {
          username: parsed.data.username,
          NOT: { id: user.id },
        },
      });
      if (taken) {
        return NextResponse.json(
          { ok: false, error: "Username already taken" },
          { status: 409 },
        );
      }
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(parsed.data.displayName != null
          ? { displayName: parsed.data.displayName }
          : {}),
        ...(parsed.data.username !== undefined
          ? { username: parsed.data.username }
          : {}),
        ...(parsed.data.avatarUrl !== undefined
          ? { avatarUrl: parsed.data.avatarUrl }
          : {}),
      },
    });

    const profile = await getUserProfile(user.id);
    return NextResponse.json({ ok: true, ...profile });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { ok: false, error: "Failed to update profile" },
      { status: 500 },
    );
  }
}
