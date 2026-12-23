import { NextResponse } from "next/server";
import { z } from "zod";
import { applyMove } from "@/lib/game-service";
import { ensurePlayer } from "@/lib/player";

const Body = z.object({
  cellIndex: z.number().int().min(0).max(80),
  value: z.number().int().min(0).max(9).optional().default(0),
  notesMode: z.boolean().optional(),
  notes: z.array(z.number().int().min(1).max(9)).max(9).optional(),
  hint: z.boolean().optional(),
  elapsedSeconds: z.number().int().min(0).max(7 * 24 * 3600).optional(),
});

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
      return NextResponse.json({ ok: false, error: "Game not found" }, { status: 404 });
    }
    const json = await req.json().catch(() => null);
    const parsed = Body.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Invalid move", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const user = await ensurePlayer();
    const result = await applyMove(user, id, parsed.data);

    if ("error" in result && result.error) {
      return NextResponse.json(
        {
          ok: false,
          error: result.error,
          session: "session" in result ? result.session : undefined,
        },
        { status: result.status },
      );
    }

    return NextResponse.json({
      ok: true,
      session: result.session,
      incorrect: "incorrect" in result ? result.incorrect : false,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { ok: false, error: "Move failed" },
      { status: 500 },
    );
  }
}
