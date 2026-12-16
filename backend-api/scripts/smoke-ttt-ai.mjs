/**
 * Smoke-test vs-AI create / move / undo for easy|medium|hard.
 * Usage: node --env-file=.env.dev --import tsx scripts/smoke-ttt-ai.mjs
 */
import { PrismaClient } from "@prisma/client";
import { createHmac, randomBytes } from "node:crypto";

const prisma = new PrismaClient();
const API = (process.env.API_PUBLIC_URL || "http://localhost:4000").replace(
  /\/+$/,
  "",
);
const SECRET = process.env.API_SECRET_KEY || "";
const LEVEL = "tictactoe";

function apiKeyEnv() {
  const raw = (
    process.env.APP_ENV?.trim() ||
    process.env.NODE_ENV?.trim() ||
    "development"
  ).toLowerCase();
  if (raw === "pro" || raw === "production") return "production";
  return "development";
}

function derivePublicKey() {
  const override = process.env.API_PUBLIC_KEY_TICTACTOE?.trim();
  if (override) return override;
  if (!SECRET) return "";
  const digest = createHmac("sha256", SECRET)
    .update(`v1:tictactoe:${apiKeyEnv()}`, "utf8")
    .digest("hex")
    .slice(0, 32);
  return `pk_${digest}`;
}

async function api(path, { method = "GET", token, body } = {}) {
  const headers = {
    Accept: "application/json",
    "X-App-Level": LEVEL,
  };
  const pk = derivePublicKey();
  if (pk) headers["X-Api-Public-Key"] = pk;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers["Content-Type"] = "application/json";
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function main() {
  const email = `ttt-smoke-${Date.now()}@example.com`;
  const user = await prisma.user.create({
    data: {
      email,
      name: "TTT Smoke",
      firstName: "TTT",
      lastName: "Smoke",
    },
  });
  const token = randomBytes(32).toString("hex");
  await prisma.session.create({
    data: {
      token,
      userId: user.id,
      level: "tictactoe",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });

  const difficulties = ["easy", "medium", "hard"];
  for (const difficulty of difficulties) {
    process.stdout.write(`create ${difficulty}… `);
    const created = await api("/v1/tictactoe/games", {
      method: "POST",
      token,
      body: { mode: "ai", difficulty },
    });
    assert(
      created.status === 201 || created.status === 200,
      `create ${difficulty} → ${created.status} ${JSON.stringify(created.data)}`,
    );
    assert(created.data.game?.aiDifficulty === difficulty, "difficulty saved");
    assert(created.data.game?.status === "active", "game active");
    const id = created.data.game.id;
    console.log("ok", id.slice(-8));

    process.stdout.write(`  move ${difficulty}… `);
    const moved = await api(`/v1/tictactoe/games/${id}/move`, {
      method: "POST",
      token,
      body: { index: 4 },
    });
    assert(
      moved.status === 200,
      `move ${difficulty} → ${moved.status} ${JSON.stringify(moved.data)}`,
    );
    assert(moved.data.game.board[4] === "X", "human X on center");
    const hist = moved.data.game.moveHistory || [];
    assert(hist.length >= 1, "history grew");
    // AI should reply unless human already won (impossible on first move)
    assert(hist.length >= 2, "AI replied");
    assert(moved.data.game.board.some((c, i) => i !== 4 && c === "O"), "AI placed O");
    console.log("ok moves", hist.length);

    process.stdout.write(`  undo ${difficulty}… `);
    const undone = await api(`/v1/tictactoe/games/${id}/undo`, {
      method: "POST",
      token,
    });
    assert(
      undone.status === 200,
      `undo ${difficulty} → ${undone.status} ${JSON.stringify(undone.data)}`,
    );
    assert(
      (undone.data.game.moveHistory || []).length === 0,
      "history cleared",
    );
    assert(
      undone.data.game.board.every((c) => !c),
      "board empty after undo",
    );
    console.log("ok");
  }

  // cleanup
  await prisma.session.deleteMany({ where: { userId: user.id } });
  await prisma.game.deleteMany({ where: { playerXId: user.id } });
  await prisma.user.delete({ where: { id: user.id } });
  console.log("\nAll AI difficulty smoke tests passed.");
}

main()
  .catch((e) => {
    console.error("\nSMOKE FAILED:", e.message || e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
