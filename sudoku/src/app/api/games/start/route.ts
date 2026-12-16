import { NextResponse } from "next/server";
import { z } from "zod";
import { startGame } from "@/lib/game-service";
import { ensurePlayer } from "@/lib/player";

const Body = z.object({
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).optional(),
  useMonthlyPriority: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const json = await req.json().catch(() => ({}));
    const parsed = Body.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Invalid body", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const user = await ensurePlayer();
    const session = await startGame(user, parsed.data);
    return NextResponse.json({ ok: true, session }, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { ok: false, error: "Failed to start game" },
      { status: 500 },
    );
  }
}
