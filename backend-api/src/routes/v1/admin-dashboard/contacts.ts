import { Router } from "express";
import { prisma } from "@/db";

const router: Router = Router();

/** GET /v1/admin-dashboard/contacts */
router.get("/contacts", async (_req, res) => {
  try {
    const contacts = await prisma.contactInquiry.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json({ ok: true, contacts });
  } catch (err) {
    console.error("[admin/contacts]", err);
    res.status(500).json({ ok: false, error: "Could not list contacts." });
  }
});

export default router;
