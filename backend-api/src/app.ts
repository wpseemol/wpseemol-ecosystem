import { Hono } from "hono";
import { cors } from "hono/cors";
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

export const app = new Hono();

app.use(
  "*",
  cors({
    origin: (origin) => {
      const allowed = allowedOrigins();
      if (!origin) return allowed[0] ?? "*";
      return allowed.includes(origin) ? origin : allowed[0] ?? "";
    },
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Accept"],
    maxAge: 86400,
  }),
);

app.get("/", (c) =>
  c.json({
    ok: true,
    service: "wpseemol-backend-api",
    docs: {
      health: "GET /health",
      contact: "POST /api/contact",
    },
  }),
);

app.get("/health", async (c) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return c.json({ ok: true, db: "up" });
  } catch {
    return c.json({ ok: false, db: "down" }, 503);
  }
});

app.post("/api/contact", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ ok: false, error: "Invalid JSON body." }, 400);
  }

  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        ok: false,
        error: "Validation failed.",
        issues: parsed.error.flatten().fieldErrors,
      },
      400,
    );
  }

  const data = parsed.data;

  // Honeypot: pretend success, do not store
  if (data.company && data.company.trim()) {
    return c.json({ ok: true, id: "ignored" }, 201);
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

    return c.json({ ok: true, id: row.id, createdAt: row.createdAt }, 201);
  } catch (err) {
    console.error("[contact]", err);
    return c.json(
      { ok: false, error: "Could not save enquiry. Try again later." },
      500,
    );
  }
});

app.notFound((c) => c.json({ ok: false, error: "Not found" }, 404));

app.onError((err, c) => {
  console.error(err);
  return c.json({ ok: false, error: "Internal server error" }, 500);
});
