import { prisma } from "@/db";
const p = await prisma.savedPlace.create({ data: { id: "tmp_e2e_place", userId: "seed_user_ava", name: "My home", category: "home", landmark: "Blue gate, opposite Sonadanga mosque", address: "Sonadanga, Khulna", lat: 22.8166, lng: 89.5403 } });
console.log(p.id);
await prisma.$disconnect();
