import { prisma } from "@/db";
import { createSessionToken, sessionExpiry } from "@/lib/session";
const out: Record<string, string> = {};
for (const id of ["seed_user_ava", "seed_user_ben"]) {
  const token = createSessionToken();
  await prisma.session.create({ data: { token, userId: id, level: "locate", expiresAt: sessionExpiry() } });
  out[id] = token;
}
const f = await prisma.friendship.findFirst({ where: { OR: [{ fromUserId: "seed_user_ava", toUserId: "seed_user_ben" }, { fromUserId: "seed_user_ben", toUserId: "seed_user_ava" }] } });
console.log(JSON.stringify({ ...out, friendship: f?.status ?? null }));
await prisma.$disconnect();
