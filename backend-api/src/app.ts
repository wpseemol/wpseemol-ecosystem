import cors from "cors";
import express from "express";
import { z } from "zod";
import { prisma } from "./db.js";

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(20).max(8000),
  projectType: z.string().trim().max(120).optional().or(z.literal("")),
  budget: z.string().trim().max(80).optional().or(z.literal("")),
  // honeypot — bots fill this; humans leave blank
  company: z.string().optional().or(z.literal("")),
});

function allowedOrigins(): string[] {
  const raw = process.env.CORS_ORIGINS || process.env.FRONTEND_URL || "";
  const list = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (list.length) return list;
  return [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "https://www.wpseemol.site",
    "https://wpseemol.site",
  ];
}

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin(origin, cb) {
        const allowed = allowedOrigins();
        if (!origin || allowed.includes(origin)) {
          cb(null, true);
          return;
        }
        cb(new Error(`CORS blocked: ${origin}`));
      },
      methods: ["GET", "POST", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Accept"],
      maxAge: 86400,
    }),
  );
  app.use(express.json({ limit: "32kb" }));

  app.get("/", (_req, res) => {
    res.json({
      ok: true,
      service: "wpseemol-backend-api",
      stack: "express + prisma + postgresql",
      docs: {
        health: "GET /health",
        contact: "POST /api/contact",
      },
    });
  });

  app.get("/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ ok: true, db: "up" });
    } catch {
      res.status(503).json({ ok: false, db: "down" });
    }
  });

  app.post("/api/contact", async (req, res) => {
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        error: "Validation failed.",
        issues: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const data = parsed.data;

    // Honeypot: pretend success, do not store
    if (data.company && data.company.trim()) {
      res.status(201).json({ ok: true, id: "ignored" });
      return;
    }

    try {
      const row = await prisma.contactInquiry.create({
        data: {
          name: data.name,
          email: data.email,
          subject: data.subject,
          message: data.message,
          projectType: data.projectType || null,
          budget: data.budget || null,
        },
        select: { id: true, createdAt: true },
      });

      res.status(201).json({ ok: true, id: row.id, createdAt: row.createdAt });
    } catch (err) {
      console.error("[contact]", err);
      res.status(500).json({
        ok: false,
        error: "Could not save enquiry. Try again later.",
      });
    }
  });

  app.use((_req, res) => {
    res.status(404).json({ ok: false, error: "Not found" });
  });

  return app;
}

const app = createApp();
export default app;
