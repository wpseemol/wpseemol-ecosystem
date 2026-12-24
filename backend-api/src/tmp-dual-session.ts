import { prisma } from "@/db";
import { createDualLoginSessions } from "@/lib/session";

if (process.env.APP_ENV !== "development") throw new Error("dev only");
const user = await prisma.user.findFirst({
  where: { NOT: { id: { startsWith: "apitest_" } } },
  orderBy: { createdAt: "asc" },
});
if (!user) throw new Error("no dev user");
const { tokens } = await createDualLoginSessions({ userId: user.id, primaryLevel: "wpseemol" });
console.log(JSON.stringify({ sudoku: tokens.sudoku }));
await prisma.$disconnect();
