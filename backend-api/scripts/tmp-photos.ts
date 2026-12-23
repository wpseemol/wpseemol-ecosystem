import { createRequire } from "node:module";
import { prisma } from "@/db";
import { expectedPublicKey } from "@/lib/api-keys";
const sharp = createRequire(import.meta.url)("/home/wpseemol/projects/wpseemol-ecosystem/node_modules/.pnpm/sharp@0.35.6_@types+node@20.19.43/node_modules/sharp");
const token = "6ee7266f88ceab54ccda7aefa78be76bc7104ec0239baac8f37655a96463563f";
const colors = [["#1b63ff","#0b1b3f","Blue gate"],["#e8a33d","#3b2208","Street sign"],["#2fa37a","#08281d","Building"]];
for (const [a,b,label] of colors) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="960"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="1280" height="960" fill="url(#g)"/><text x="80" y="860" font-size="120" font-family="sans-serif" font-weight="700" fill="#fff">${label}</text></svg>`;
  const buf = await sharp(Buffer.from(svg)).jpeg({ quality: 82 }).toBuffer();
  const f = new FormData();
  f.append("file", new Blob([buf], { type: "image/jpeg" }), "p.jpg");
  f.append("width", "1280"); f.append("height", "960");
  const r = await fetch("http://localhost:4000/v1/places/tmp_e2e_place/photos", { method: "POST", headers: { "X-App-Level": "locate", "X-Api-Public-Key": expectedPublicKey("locate"), Authorization: `Bearer ${token}` }, body: f });
  console.log(r.status, buf.length);
}
const p = await prisma.savedPlace.update({ where: { id: "tmp_e2e_place" }, data: { photosPublic: true, shareSlug: "tmpE2Eslug01" } });
console.log(p.shareSlug);
await prisma.$disconnect();
