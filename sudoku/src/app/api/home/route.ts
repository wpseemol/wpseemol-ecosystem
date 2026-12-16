import { NextResponse } from "next/server";
import { getHomePayload } from "@/lib/game-service";
import { ensurePlayer } from "@/lib/player";

export async function GET() {
  try {
    const user = await ensurePlayer();
    const payload = await getHomePayload(user);
    return NextResponse.json({ ok: true, ...payload });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { ok: false, error: "Failed to load home" },
      { status: 500 },
    );
  }
}
