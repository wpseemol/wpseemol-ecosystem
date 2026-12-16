import { NextResponse } from "next/server";
import { getUserProfile } from "@/lib/game-service";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const profile = await getUserProfile(id);
    if (!profile) {
      return NextResponse.json(
        { ok: false, error: "User not found" },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true, ...profile });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { ok: false, error: "Failed to load user" },
      { status: 500 },
    );
  }
}
