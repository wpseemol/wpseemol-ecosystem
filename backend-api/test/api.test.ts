/**
 * API integration tests — dev database only.
 *
 *   pnpm --filter backend-api test:api
 *
 * Boots the real Express app on a random port and calls it over HTTP. Test
 * users / sessions / ads use fixed `apitest_` ids and are removed afterwards;
 * analytics counters touched by the tests are restored to their exact values.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import type { AppLevel } from "@prisma/client";

const mode = process.env.APP_ENV || process.env.NODE_ENV;
if (mode === "production" || mode === "pro") {
  throw new Error("API tests write to the database — run them against the dev database only.");
}

const { createApp } = await import("@/app");
const { prisma } = await import("@/db");
const { expectedPublicKey } = await import("@/lib/api-keys");
const { createLoginSession } = await import("@/lib/session");
const { deleteObject } = await import("@/lib/storage");
const { gzipSync, gunzipSync } = await import("node:zlib");

const ADMIN = { id: "apitest_admin", email: "apitest-admin@example.test", googleId: "apitest-g-admin" };
const USER = { id: "apitest_user", email: "apitest-user@example.test", googleId: "apitest-g-user" };
/** Admin email but no Google link (a password account squatting the address). */
const SQUATTER = { id: "apitest_squat", email: "apitest-squat@example.test", googleId: null };
/** Tic-tac-toe players for the friends / notifications / profile tests. */
const P1 = { id: "apitest_f1", email: "apitest-f1@example.test", googleId: "apitest-g-f1" };
const P2 = { id: "apitest_f2", email: "apitest-f2@example.test", googleId: "apitest-g-f2" };
const P3 = { id: "apitest_f3", email: "apitest-f3@example.test", googleId: "apitest-g-f3" };
const TEST_IDS = [ADMIN.id, USER.id, SQUATTER.id, P1.id, P2.id, P3.id];

const ORIGIN = "http://localhost:3003";
const realAdminEmails = process.env.ADMIN_EMAILS;

let server: Server;
let base = "";
const tokens: Record<string, string> = {};
const createdAdIds: string[] = [];

type Opts = {
  level?: AppLevel;
  key?: string | null;
  token?: string;
  method?: string;
  body?: unknown;
  rawBody?: string;
  headers?: Record<string, string>;
};

async function call(path: string, opts: Opts = {}) {
  const level = opts.level ?? "admin";
  const headers: Record<string, string> = {
    Accept: "application/json",
    Origin: ORIGIN,
    "X-App-Level": level,
    ...opts.headers,
  };
  const key = opts.key === undefined ? expectedPublicKey(level) : opts.key;
  if (key) headers["X-Api-Public-Key"] = key;
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  let body: string | undefined;
  if (opts.rawBody !== undefined) body = opts.rawBody;
  else if (opts.body !== undefined) body = JSON.stringify(opts.body);
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(base + path, { method: opts.method ?? (body ? "POST" : "GET"), headers, body });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    /* non-JSON */
  }
  return { status: res.status, json, text };
}

/* ── analytics snapshot so tracking tests leave no trace ───────────────────── */

const TRACK_APP = "sudoku";
const today = () => new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);

async function snapshotVisits() {
  const day = today();
  return {
    day: await prisma.siteVisitDay.findMany({ where: { app: TRACK_APP, day } }),
    country: await prisma.siteVisitCountry.findMany({ where: { app: TRACK_APP, day } }),
    path: await prisma.siteVisitPath.findMany({ where: { app: TRACK_APP, day } }),
    visitors: (await prisma.siteVisitor.findMany({ where: { app: TRACK_APP, day }, select: { hash: true } })).map((v) => v.hash),
  };
}
type Snapshot = Awaited<ReturnType<typeof snapshotVisits>>;
let visitSnapshot: Snapshot;

async function restoreVisits(s: Snapshot) {
  const day = today();
  await prisma.siteVisitor.deleteMany({ where: { app: TRACK_APP, day, hash: { notIn: s.visitors } } });
  await prisma.siteVisitDay.deleteMany({ where: { app: TRACK_APP, day } });
  await prisma.siteVisitCountry.deleteMany({ where: { app: TRACK_APP, day } });
  await prisma.siteVisitPath.deleteMany({ where: { app: TRACK_APP, day } });
  if (s.day.length) await prisma.siteVisitDay.createMany({ data: s.day });
  if (s.country.length) await prisma.siteVisitCountry.createMany({ data: s.country });
  if (s.path.length) await prisma.siteVisitPath.createMany({ data: s.path });
}

async function cleanupFixtures() {
  const sketches = await prisma.sketchProject.findMany({ where: { userId: { in: TEST_IDS } } });
  for (const p of sketches) {
    await deleteObject(p.fileKey).catch(() => undefined);
    await deleteObject(p.thumbKey).catch(() => undefined);
  }
  await prisma.sketchProject.deleteMany({ where: { userId: { in: TEST_IDS } } });
  await prisma.sudokuChampionAward.deleteMany({ where: { winnerUserId: { in: TEST_IDS } } });
  await prisma.sudokuGame.deleteMany({ where: { userId: { in: TEST_IDS } } });
  await prisma.notification.deleteMany({ where: { userId: { in: TEST_IDS } } });
  await prisma.ad.deleteMany({ where: { ownerUserId: { in: TEST_IDS } } });
  await prisma.sudokuEasyPuzzle.updateMany({
    where: { firstSolverId: { in: TEST_IDS } },
    data: { firstSolverId: null, firstSolvedAt: null },
  });
  await prisma.sudokuMediumPuzzle.updateMany({
    where: { firstSolverId: { in: TEST_IDS } },
    data: { firstSolverId: null, firstSolvedAt: null },
  });
  await prisma.sudokuHardPuzzle.updateMany({
    where: { firstSolverId: { in: TEST_IDS } },
    data: { firstSolverId: null, firstSolvedAt: null },
  });
  await prisma.game.deleteMany({
    where: { OR: [{ playerXId: { in: TEST_IDS } }, { playerOId: { in: TEST_IDS } }] },
  });
  await prisma.session.deleteMany({ where: { userId: { in: TEST_IDS } } });
  await prisma.loginEvent.deleteMany({ where: { userId: { in: TEST_IDS } } });
  await prisma.user.deleteMany({ where: { id: { in: TEST_IDS } } });
}

before(async () => {
  await cleanupFixtures();
  process.env.ADMIN_EMAILS = [realAdminEmails, ADMIN.email, SQUATTER.email].filter(Boolean).join(",");
  for (const u of [ADMIN, USER, SQUATTER, P1, P2, P3]) {
    await prisma.user.create({ data: { id: u.id, email: u.email, googleId: u.googleId, name: `API test ${u.id}` } });
  }
  tokens.admin = (await createLoginSession({ userId: ADMIN.id, level: "admin" })).token;
  tokens.adminOnWpseemol = (await createLoginSession({ userId: ADMIN.id, level: "wpseemol" })).token;
  tokens.user = (await createLoginSession({ userId: USER.id, level: "admin" })).token;
  tokens.squatter = (await createLoginSession({ userId: SQUATTER.id, level: "admin" })).token;
  for (const p of [P1, P2, P3]) {
    tokens[p.id] = (await createLoginSession({ userId: p.id, level: "tictactoe" })).token;
  }
  visitSnapshot = await snapshotVisits();

  server = createApp().listen(0);
  await new Promise<void>((r) => server.once("listening", () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise<void>((r) => server.close(() => r()));
  if (createdAdIds.length) await prisma.ad.deleteMany({ where: { id: { in: createdAdIds } } });
  await restoreVisits(visitSnapshot);
  await cleanupFixtures();
  process.env.ADMIN_EMAILS = realAdminEmails;
  await prisma.$disconnect();
});

/* ── tests ─────────────────────────────────────────────────────────────────── */

describe("app gate (public key + app level)", () => {
  test("health needs no key", async () => {
    assert.equal((await call("/v1/health", { key: null })).status, 200);
  });
  test("missing public key → 401", async () => {
    assert.equal((await call("/v1/ads", { key: null })).status, 401);
  });
  test("another app's key → 403", async () => {
    assert.equal((await call("/v1/ads", { level: "admin", key: expectedPublicKey("locate") })).status, 403);
  });
  test("unknown app level → 403", async () => {
    const r = await call("/v1/ads", { key: "x", headers: { "X-App-Level": "hacker" } });
    assert.equal(r.status, 403);
  });
  test("project routes are locked to their app", async () => {
    assert.equal((await call("/v1/social/posts", { level: "locate" })).status, 403);
  });
  test("JSON body over 32kb is rejected", async () => {
    const r = await call("/v1/track", { level: "wpseemol", rawBody: JSON.stringify({ app: "sudoku", path: "x".repeat(40_000) }) });
    assert.equal(r.status, 413);
    assert.equal(r.json.ok, false, "JSON error, not Express's HTML page");
    assert.ok(!/node_modules|\.ts:\d/.test(r.text), "no stack trace in the error body");
  });
  test("malformed JSON → 400 without stack trace", async () => {
    const r = await call("/v1/track", { level: "wpseemol", rawBody: "{bad json" });
    assert.equal(r.status, 400);
    assert.equal(r.json.ok, false);
    assert.ok(!/node_modules|\.ts:\d/.test(r.text));
  });
  test("unknown browser origin → 403 JSON", async () => {
    const r = await call("/v1/health", { key: null, headers: { Origin: "https://evil.example" } });
    assert.equal(r.status, 403);
    assert.equal(r.json.ok, false);
  });
});

describe("auth", () => {
  test("/v1/auth/me without token → 401", async () => {
    assert.equal((await call("/v1/auth/me")).status, 401);
  });
  test("/v1/auth/me with a session → own user", async () => {
    const r = await call("/v1/auth/me", { token: tokens.user });
    assert.equal(r.status, 200);
    assert.equal((r.json.user as { email: string }).email, USER.email);
  });
  test("garbage / SQL-looking bearer tokens → 401", async () => {
    for (const token of ["fake", "' OR 1=1 --", "a".repeat(5000)]) {
      assert.equal((await call("/v1/auth/me", { token })).status, 401, token.slice(0, 20));
    }
  });
  test("password register is off unless ALLOW_PASSWORD_LOGIN", async () => {
    if (process.env.ALLOW_PASSWORD_LOGIN === "true") return;
    const r = await call("/v1/auth/register", { level: "wpseemol", body: { email: "x@example.test", password: "Secret123!" } });
    assert.equal(r.status, 404);
  });
});

describe("admin gate (/v1/admin-dashboard)", () => {
  test("no token → 401", async () => {
    assert.equal((await call("/v1/admin-dashboard/me")).status, 401);
  });
  test("admin session + ADMIN_EMAILS → 200", async () => {
    const r = await call("/v1/admin-dashboard/me", { token: tokens.admin });
    assert.equal(r.status, 200);
  });
  test("old /v1/admin path still answers", async () => {
    assert.equal((await call("/v1/admin/me", { token: tokens.admin })).status, 200);
  });
  test("non-admin email → 403", async () => {
    assert.equal((await call("/v1/admin-dashboard/stats", { token: tokens.user })).status, 403);
  });
  test("admin's session from another app → 403", async () => {
    assert.equal((await call("/v1/admin-dashboard/stats", { token: tokens.adminOnWpseemol })).status, 403);
  });
  test("admin token sent with another app's level/key → 403", async () => {
    assert.equal((await call("/v1/admin-dashboard/stats", { token: tokens.admin, level: "wpseemol" })).status, 403);
  });
  test("admin email without Google link → 403", async () => {
    assert.equal((await call("/v1/admin-dashboard/stats", { token: tokens.squatter })).status, 403);
  });
  test("removing the email from ADMIN_EMAILS locks out immediately", async () => {
    const saved = process.env.ADMIN_EMAILS;
    process.env.ADMIN_EMAILS = realAdminEmails ?? "";
    try {
      assert.equal((await call("/v1/admin-dashboard/me", { token: tokens.admin })).status, 403);
    } finally {
      process.env.ADMIN_EMAILS = saved;
    }
  });
  test("dashboard reads return their shapes", async () => {
    const stats = await call("/v1/admin-dashboard/stats", { token: tokens.admin });
    assert.equal(stats.status, 200);
    assert.equal(typeof (stats.json.stats as { users: number }).users, "number");
    const visits = await call("/v1/admin-dashboard/visits?days=7", { token: tokens.admin });
    assert.equal(visits.status, 200);
    assert.equal((visits.json.series as unknown[]).length, 7);
    assert.ok(Array.isArray(visits.json.countries));
    const odd = await call("/v1/admin-dashboard/visits?days=9999", { token: tokens.admin });
    assert.equal((odd.json.series as unknown[]).length, 30, "unknown range falls back to 30");
    const usage = await call("/v1/admin-dashboard/usage", { token: tokens.admin });
    assert.equal(usage.status, 200);
    assert.equal(typeof (usage.json.limits as { dbBytes: number }).dbBytes, "number");
  });
});

describe("admin users", () => {
  test("SQL injection in search is just text", async () => {
    const q = encodeURIComponent(`'; DROP TABLE "User"; --`);
    const r = await call(`/v1/admin-dashboard/users?q=${q}`, { token: tokens.admin });
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.json.users));
    assert.ok((await prisma.user.count()) > 0, "User table still there");
  });
  test("role filter comes from ADMIN_EMAILS", async () => {
    const r = await call("/v1/admin-dashboard/users?role=admin&q=apitest", { token: tokens.admin });
    const emails = (r.json.users as { email: string; role: string }[]).map((u) => u.email);
    assert.ok(emails.includes(ADMIN.email));
    assert.ok(!emails.includes(USER.email));
  });
  test("malformed id → 404 before any query", async () => {
    const r = await call(`/v1/admin-dashboard/users/${encodeURIComponent("' OR 1=1")}`, { token: tokens.admin, method: "PATCH", body: { disabled: true } });
    assert.equal(r.status, 404);
  });
  test("unknown id → 404", async () => {
    const r = await call("/v1/admin-dashboard/users/apitest_nobody", { token: tokens.admin, method: "PATCH", body: { disabled: true } });
    assert.equal(r.status, 404);
  });
  test("role changes are not accepted", async () => {
    const r = await call(`/v1/admin-dashboard/users/${USER.id}`, { token: tokens.admin, method: "PATCH", body: { disabled: false, role: "admin" } });
    assert.equal(r.status, 400);
  });
  test("can't disable an ADMIN_EMAILS account", async () => {
    const r = await call(`/v1/admin-dashboard/users/${SQUATTER.id}`, { token: tokens.admin, method: "PATCH", body: { disabled: true } });
    assert.equal(r.status, 400);
  });
  test("disable signs the user out, enable lets them back", async () => {
    const off = await call(`/v1/admin-dashboard/users/${USER.id}`, { token: tokens.admin, method: "PATCH", body: { disabled: true } });
    assert.equal(off.status, 200);
    assert.equal((await call("/v1/auth/me", { token: tokens.user })).status, 401);
    const on = await call(`/v1/admin-dashboard/users/${USER.id}`, { token: tokens.admin, method: "PATCH", body: { disabled: false } });
    assert.equal(on.status, 200);
    tokens.user = (await createLoginSession({ userId: USER.id, level: "admin" })).token;
    assert.equal((await call("/v1/auth/me", { token: tokens.user })).status, 200);
  });
});

describe("admin ads", () => {
  const good = {
    advertiser: "locate",
    kind: "tool",
    design: "classic",
    headline: "API test headline",
    body: "API test body text",
    cta: "Open",
    url: "/places",
    active: false,
  };

  test("pageSize: allowed values only", async () => {
    const r12 = await call("/v1/admin-dashboard/ads?pageSize=12", { token: tokens.admin });
    assert.equal(r12.json.pageSize, 12);
    assert.ok((r12.json.ads as unknown[]).length <= 12);
    const bad = await call("/v1/admin-dashboard/ads?pageSize=100000", { token: tokens.admin });
    assert.equal(bad.json.pageSize, 24);
    const neg = await call("/v1/admin-dashboard/ads?page=-5", { token: tokens.admin });
    assert.equal(neg.json.page, 1);
  });
  test("hostile ad input is rejected", async () => {
    const cases: Record<string, unknown>[] = [
      { ...good, url: "javascript:alert(1)" },
      { ...good, url: "//evil.example" },
      { ...good, mediaUrl: "data:image/svg+xml,<svg>" },
      { ...good, headline: "<script>alert(1)</script>" },
      { ...good, headline: "x".repeat(10_000) },
      { ...good, advertiser: "evil" },
      { ...good, active: "yes" },
      { ...good, headline: 123 },
    ];
    for (const body of cases) {
      const r = await call("/v1/admin-dashboard/ads", { token: tokens.admin, body });
      assert.equal(r.status, 400, JSON.stringify(body).slice(0, 80));
    }
  });
  test("create → pause → delete", async () => {
    const created = await call("/v1/admin-dashboard/ads", { token: tokens.admin, body: good });
    assert.equal(created.status, 201);
    const id = (created.json.ad as { id: string }).id;
    createdAdIds.push(id);
    const patched = await call(`/v1/admin-dashboard/ads/${id}`, { token: tokens.admin, method: "PATCH", body: { active: true } });
    assert.equal((patched.json.ad as { active: boolean }).active, true);
    assert.equal((await call(`/v1/admin-dashboard/ads/${id}`, { token: tokens.admin, method: "DELETE" })).status, 200);
    assert.equal((await call(`/v1/admin-dashboard/ads/${id}`, { token: tokens.admin, method: "DELETE" })).status, 404);
  });
  test("unknown ad / post / comment → 404", async () => {
    const t = { token: tokens.admin };
    assert.equal((await call("/v1/admin-dashboard/ads/apitest_none", { ...t, method: "PATCH", body: { active: true } })).status, 404);
    assert.equal((await call("/v1/admin-dashboard/posts/apitest_none", { ...t, method: "DELETE" })).status, 404);
    assert.equal((await call("/v1/admin-dashboard/comments/apitest_none", { ...t, method: "DELETE" })).status, 404);
  });
  test("non-admins can't create ads", async () => {
    assert.equal((await call("/v1/admin-dashboard/ads", { token: tokens.user, body: good })).status, 403);
  });
  test("ad formats: poster / banner need an image, text drops it, feed shows format", async () => {
    const make = (body: Record<string, unknown>) => call("/v1/admin-dashboard/ads", { token: tokens.admin, body });
    const poster = { advertiser: "locate", format: "poster", headline: "Poster ad", url: "/places", active: false };
    const noImage = await make(poster);
    assert.equal(noImage.status, 400);
    assert.match(String(noImage.json.error), /needs an image/);
    assert.equal((await make({ ...good, format: "banner" })).status, 400);
    assert.equal((await make({ ...good, format: "huge" })).status, 400);
    assert.equal((await make({ ...good, format: "text", body: "" })).status, 400, "text ads need body");

    const p = await make({ ...poster, mediaUrl: "https://cdn.example.test/poster.jpg" });
    assert.equal(p.status, 201);
    const pAd = p.json.ad as { id: string; format: string; cta: string; body: string };
    createdAdIds.push(pAd.id);
    assert.deepEqual([pAd.format, pAd.cta, pAd.body], ["poster", "Learn more", ""]);

    const t = await make({ ...good, format: "text", mediaUrl: "https://cdn.example.test/x.jpg", active: true });
    assert.equal(t.status, 201);
    const tAd = t.json.ad as { id: string; mediaUrl: string | null };
    createdAdIds.push(tAd.id);
    assert.equal(tAd.mediaUrl, null, "text ads never carry an image");

    const list = await call("/v1/admin-dashboard/ads?format=poster&pageSize=96", { token: tokens.admin });
    assert.ok((list.json.ads as { format: string }[]).every((a) => a.format === "poster"));
    assert.ok((list.json.options as { formats: string[] }).formats.includes("banner"));

    const feed = await call("/v1/ads?limit=150", { level: "tictactoe" });
    assert.ok((feed.json.ads as { format?: string }[]).every((a) => typeof a.format === "string"));
  });
  test("ad images: admin-only upload kind", async () => {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" }), "x.png");
    const r = await fetch(`${base}/v1/uploads/ad-images`, {
      method: "POST",
      headers: {
        Origin: ORIGIN,
        "X-App-Level": "tictactoe",
        "X-Api-Public-Key": expectedPublicKey("tictactoe") ?? "",
        Authorization: `Bearer ${tokens[P1.id]}`,
      },
      body: form,
    });
    assert.equal(r.status, 403);
    assert.equal((await call("/v1/admin-dashboard/ads/image", { token: tokens.user, method: "POST" })).status, 403);
  });
});

describe("visitor tracking (/v1/track)", () => {
  const track = (body: unknown, headers: Record<string, string> = {}) =>
    call("/v1/track", { level: "wpseemol", body, headers: { "User-Agent": "Mozilla/5.0 apitest", ...headers } });

  test("counts a view with country + normalized path", async () => {
    const r = await track({ app: TRACK_APP, path: "/profile/12345?tab=1#x" }, { "x-vercel-ip-country": "gb" });
    assert.equal(r.status, 204);
    const day = today();
    const country = await prisma.siteVisitCountry.findUnique({ where: { app_day_country: { app: TRACK_APP, day, country: "GB" } } });
    assert.ok(country && country.views >= 1);
    const path = await prisma.siteVisitPath.findUnique({ where: { app_day_path: { app: TRACK_APP, day, path: "/profile/:id" } } });
    assert.ok(path && path.views >= 1);
  });
  test("same visitor twice = 2 views, 1 visitor", async () => {
    const day = today();
    const ua = { "User-Agent": `Mozilla/5.0 apitest-${Date.now()}` };
    const beforeRow = await prisma.siteVisitDay.findUnique({ where: { app_day: { app: TRACK_APP, day } } });
    await track({ app: TRACK_APP, path: "/a" }, ua);
    await track({ app: TRACK_APP, path: "/b" }, ua);
    const afterRow = await prisma.siteVisitDay.findUnique({ where: { app_day: { app: TRACK_APP, day } } });
    assert.equal((afterRow?.views ?? 0) - (beforeRow?.views ?? 0), 2);
    assert.equal((afterRow?.visitors ?? 0) - (beforeRow?.visitors ?? 0), 1);
  });
  test("bad country header becomes ZZ", async () => {
    await track({ app: TRACK_APP, path: "/" }, { "x-vercel-ip-country": "'; DROP--" });
    const zz = await prisma.siteVisitCountry.findUnique({ where: { app_day_country: { app: TRACK_APP, day: today(), country: "ZZ" } } });
    assert.ok(zz);
  });
  test("hostile input and bots are ignored (204, nothing stored)", async () => {
    const day = today();
    const beforeRow = await prisma.siteVisitDay.findUnique({ where: { app_day: { app: TRACK_APP, day } } });
    for (const body of [{ app: "sudoku'; DROP TABLE x;--", path: "/" }, { app: ["sudoku"], path: {} }, {}, []]) {
      assert.equal((await track(body)).status, 204);
    }
    assert.equal((await track(null)).status, 400, "bare null is not a JSON object");
    assert.equal((await track({ app: TRACK_APP, path: "/" }, { "User-Agent": "Googlebot/2.1" })).status, 204);
    const afterRow = await prisma.siteVisitDay.findUnique({ where: { app_day: { app: TRACK_APP, day } } });
    assert.equal(afterRow?.views, beforeRow?.views);
  });
  test("script tags in the path are stripped", async () => {
    await track({ app: TRACK_APP, path: "/<script>alert(1)</script>" });
    const rows = await prisma.siteVisitPath.findMany({ where: { app: TRACK_APP, day: today() } });
    assert.ok(rows.every((r) => !/[<>]/.test(r.path)));
  });
});

describe("contact form", () => {
  test("rejects HTML and bad email", async () => {
    const r = await call("/api/contact", {
      level: "wpseemol",
      body: { name: "<b>x</b>", email: "not-an-email", subject: "Hi", message: "Hello there friend" },
    });
    assert.equal(r.status, 400);
  });
});

describe("tic-tac-toe friends, notifications, profiles", () => {
  const as = (p: { id: string }, path: string, opts: Opts = {}) =>
    call(`/v1/tictactoe${path}`, { level: "tictactoe", token: tokens[p.id], ...opts });

  type Suggestion = { user: { id: string }; mutualCount: number; mutualPreview: { id: string }[] };
  type Notif = { id: string; type: string; readAt: string | null; actor: { id: string } | null; friendship: { id: string; status: string } | null };

  test("friend request → notification → accept → requester notified", async () => {
    const sent = await as(P1, "/friends", { body: { userId: P2.id } });
    assert.equal(sent.status, 201);
    const friendshipId = (sent.json.friendship as { id: string }).id;

    const inbox = await as(P2, "/notifications");
    assert.equal(inbox.status, 200);
    assert.ok((inbox.json.unread as number) >= 1);
    const n = (inbox.json.notifications as Notif[]).find((x) => x.friendship?.id === friendshipId);
    assert.equal(n?.type, "friend_request");
    assert.equal(n?.actor?.id, P1.id);
    assert.equal(n?.friendship?.status, "pending");

    assert.equal((await as(P2, `/friends/${friendshipId}/accept`, { method: "POST" })).status, 200);
    const after = await as(P2, "/notifications");
    const same = (after.json.notifications as Notif[]).find((x) => x.friendship?.id === friendshipId);
    assert.ok(same?.readAt, "accepting marks the request notification read");

    const p1Inbox = await as(P1, "/notifications");
    const accepted = (p1Inbox.json.notifications as Notif[]).find((x) => x.type === "friend_accepted");
    assert.equal(accepted?.actor?.id, P2.id);
  });

  test("sending to someone who already asked you accepts their request", async () => {
    const theirs = await as(P3, "/friends", { body: { userId: P2.id } });
    assert.equal(theirs.status, 201);
    const mine = await as(P2, "/friends", { body: { userId: P3.id } });
    assert.equal(mine.json.accepted, true);
  });

  test("people you may know: friend-of-friend with mutual count + preview", async () => {
    const r = await as(P1, "/friends/suggestions?limit=48");
    assert.equal(r.status, 200);
    const list = r.json.suggestions as Suggestion[];
    const p3 = list.find((s) => s.user.id === P3.id);
    assert.ok(p3, "P3 is suggested to P1 through P2");
    assert.equal(p3.mutualCount, 1);
    assert.equal(p3.mutualPreview[0]?.id, P2.id);
    assert.ok(!list.some((s) => s.user.id === P2.id), "existing friends are not suggested");
    assert.ok(!list.some((s) => s.user.id === P1.id), "never suggests yourself");
    assert.ok(!JSON.stringify(list).includes("@example.test"), "no emails in suggestion cards");
  });

  test("Remove hides a suggestion for good", async () => {
    assert.equal((await as(P1, `/friends/suggestions/${P3.id}/dismiss`, { method: "POST" })).status, 200);
    const r = await as(P1, "/friends/suggestions?limit=48");
    assert.ok(!(r.json.suggestions as Suggestion[]).some((s) => s.user.id === P3.id));
    assert.equal((await as(P1, "/friends/suggestions/apitest_nobody/dismiss", { method: "POST" })).status, 404);
    assert.equal((await as(P1, `/friends/suggestions/${P1.id}/dismiss`, { method: "POST" })).status, 400);
  });

  test("declined requests can't be re-sent within a week", async () => {
    const sent = await as(P1, "/friends", { body: { userId: P3.id } });
    const id = (sent.json.friendship as { id: string }).id;
    assert.equal((await as(P3, `/friends/${id}/decline`, { method: "POST" })).status, 200);
    const again = await as(P1, "/friends", { body: { userId: P3.id } });
    assert.equal(again.json.already, true);
    // The one who declined may still ask later.
    const reverse = await as(P3, "/friends", { body: { userId: P1.id } });
    assert.equal(reverse.status, 201);
    assert.equal((await as(P1, `/friends/${id}`, { method: "DELETE" })).status, 404, "can't cancel a request you received");
    assert.equal((await as(P3, `/friends/${id}`, { method: "DELETE" })).status, 200, "sender can cancel");
  });

  test("unfriend: only the two friends can, notifications go with it", async () => {
    const list = await as(P1, "/friends");
    const link = (list.json.friends as { id: string; user: { id: string } }[]).find((f) => f.user.id === P2.id)!;
    assert.equal((await as(P3, `/friends/${link.id}`, { method: "DELETE" })).status, 404, "outsider can't");
    assert.equal((await as(P1, `/friends/${link.id}`, { method: "DELETE" })).status, 200);
    assert.equal(await prisma.notification.count({ where: { friendshipId: link.id } }), 0);
  });

  test("mark notifications read", async () => {
    const r = await as(P1, "/notifications/read", { body: {} });
    assert.equal(r.status, 200);
    assert.equal((await as(P1, "/notifications")).json.unread, 0);
    assert.equal((await as(P1, "/notifications/read", { body: { ids: ["' OR 1=1"] } })).status, 400);
    assert.equal((await as(P1, "/notifications/read", { body: { all: true } })).status, 400);
  });

  test("profile privacy: email hidden by default, phone / birthday only when public", async () => {
    const view = await as(P2, `/users/${P1.id}`);
    assert.equal(view.status, 200);
    const profile = view.json.profile as { email: string | null; phone: string | null; birthDate: string | null };
    assert.equal(profile.email, null);
    assert.equal(profile.phone, null);
    assert.equal(profile.birthDate, null);

    const patch = await call("/v1/auth/profile", {
      level: "tictactoe",
      token: tokens[P1.id],
      method: "PATCH",
      body: { phone: "+880 1712-345678", phonePublic: true, birthDate: "1998-04-21", birthDatePublic: false },
    });
    assert.equal(patch.status, 200);
    const me = patch.json.user as { phone: string; birthDate: string; emailPublic: boolean };
    assert.equal(me.phone, "+8801712345678");
    assert.equal(me.birthDate, "1998-04-21");
    assert.equal(me.emailPublic, false);

    const after = (await as(P2, `/users/${P1.id}`)).json.profile as typeof profile;
    assert.equal(after.phone, "+8801712345678");
    assert.equal(after.birthDate, null, "birthday stays hidden");
    assert.equal(after.email, null);

    await call("/v1/auth/profile", { level: "tictactoe", token: tokens[P1.id], method: "PATCH", body: { emailPublic: true, birthDatePublic: true } });
    const open = (await as(P2, `/users/${P1.id}`)).json.profile as typeof profile;
    assert.equal(open.email, P1.email);
    assert.equal(open.birthDate, "1998-04-21");
  });

  test("hostile profile input is rejected", async () => {
    const bad: Record<string, unknown>[] = [
      { phone: "<script>alert(1)</script>" },
      { phone: "12345" },
      { birthDate: "2001-02-30" },
      { birthDate: "3000-01-01" },
      { birthDate: "1800-01-01" },
      { birthDate: "21/04/1998" },
      { emailPublic: "yes" },
    ];
    for (const body of bad) {
      const r = await call("/v1/auth/profile", { level: "tictactoe", token: tokens[P1.id], method: "PATCH", body });
      assert.equal(r.status, 400, JSON.stringify(body));
    }
  });

  test("gates: login, app level, bad / unknown ids", async () => {
    assert.equal((await call("/v1/tictactoe/notifications", { level: "tictactoe" })).status, 401);
    assert.equal((await call("/v1/tictactoe/notifications", { level: "social", token: tokens[P1.id] })).status, 403);
    assert.equal((await as(P1, "/users/apitest_nobody")).status, 404);
    assert.equal((await as(P1, `/users/${encodeURIComponent("' OR 1=1 --")}`)).status, 404);
    assert.equal((await as(P1, "/users/search?q=apitest")).status, 200, "search still wins over /users/:userId");
  });
});

describe("web push (/v1/push)", () => {
  // Fake FCM endpoints: valid shape, never sent to (subscriptions are removed before any notify()).
  const endpoint = (n: number) => `https://fcm.googleapis.com/fcm/send/apitest-${n}-${"x".repeat(40)}`;
  const keys = { p256dh: "B".repeat(87), auth: "A".repeat(22) };
  const push = (path: string, token?: string, body?: unknown) =>
    call(`/v1/push${path}`, { level: "tictactoe", token, method: body === undefined ? "GET" : "POST", body });

  after(async () => {
    await prisma.pushSubscription.deleteMany({ where: { endpoint: { contains: "apitest-" } } });
  });

  test("public key is served", async () => {
    const r = await push("/public-key");
    assert.equal(r.status, 200);
    assert.equal(r.json.enabled, true);
    assert.match(String(r.json.publicKey), /^[A-Za-z0-9_-]{80,}$/);
  });

  test("subscribe needs login and a real push service", async () => {
    assert.equal((await push("/subscribe", undefined, { endpoint: endpoint(1), keys })).status, 401);
    const hostile: unknown[] = [
      { endpoint: "http://fcm.googleapis.com/fcm/send/x", keys },
      { endpoint: "https://localhost/fcm/send/x", keys },
      { endpoint: "https://169.254.169.254/latest/meta-data", keys },
      { endpoint: "https://fcm.googleapis.com.evil.example/x", keys },
      { endpoint: "https://fcm.googleapis.com:8443/x", keys },
      { endpoint: "javascript:alert(1)", keys },
      { endpoint: endpoint(1), keys: { p256dh: "<script>", auth: keys.auth } },
      { endpoint: endpoint(1), keys, extra: "nope" },
      { endpoint: `${endpoint(1)}${"y".repeat(1000)}`, keys },
      "just a string",
    ];
    for (const body of hostile) {
      assert.equal((await push("/subscribe", tokens[P1.id], body)).status, 400, JSON.stringify(body).slice(0, 80));
    }
  });

  test("subscribe, status, move to another user, unsubscribe", async () => {
    assert.equal((await push("/subscribe", tokens[P1.id], { endpoint: endpoint(2), keys })).status, 201);
    assert.equal((await push("/subscribe", tokens[P1.id], { endpoint: endpoint(2), keys })).status, 201, "idempotent");
    assert.equal((await push("/status", tokens[P1.id])).json.devices, 1);

    // Same browser, other account signs in → the subscription moves.
    assert.equal((await push("/subscribe", tokens[P2.id], { endpoint: endpoint(2), keys })).status, 201);
    assert.equal((await push("/status", tokens[P1.id])).json.devices, 0);
    assert.equal((await push("/status", tokens[P2.id])).json.devices, 1);

    // P1 can't remove P2's device.
    assert.equal((await push("/unsubscribe", tokens[P1.id], { endpoint: endpoint(2) })).json.removed, 0);
    assert.equal((await push("/unsubscribe", tokens[P2.id], { endpoint: endpoint(2) })).json.removed, 1);
    assert.equal((await push("/status", tokens[P2.id])).json.devices, 0);
  });

  test("test push with no devices sends nothing", async () => {
    const r = await push("/test", tokens[P3.id], {});
    assert.equal(r.status, 200);
    assert.equal(r.json.sent, 0);
  });
});

describe("live notifications (/v1/notifications/wait)", () => {
  const wait = (qs: string, token?: string, level: AppLevel = "tictactoe") =>
    call(`/v1/notifications/wait${qs}`, { level, token });

  test("needs login", async () => {
    const r = await wait("?wait=0");
    assert.equal(r.status, 401);
    assert.equal(typeof r.json.error, "string");
  });

  test("rejects hostile query", async () => {
    for (const qs of [
      "?wait=0&since=%3Cscript%3E",
      "?wait=0&since='%3B%20DROP%20TABLE%20users",
      `?wait=0&since=${"a".repeat(200)}`,
      "?wait=99",
      "?wait=-1",
      "?wait=abc",
      "?wait=0&extra=1",
    ]) {
      const r = await wait(qs, tokens[P1.id]);
      assert.equal(r.status, 400, qs);
      assert.equal(typeof r.json.error, "string", qs);
    }
  });

  test("cursor changes when a notification arrives", async () => {
    const first = await wait("?wait=0", tokens[P1.id]);
    assert.equal(first.status, 200);
    assert.equal(first.json.live, true);
    const cursor = String(first.json.cursor);

    const same = await wait(`?wait=0&since=${encodeURIComponent(cursor)}`, tokens[P1.id]);
    assert.equal(same.json.changed, false);
    assert.equal(same.json.cursor, cursor);

    await prisma.notification.create({
      data: { userId: P1.id, actorId: P2.id, type: "friend_request", app: "tictactoe" },
    });
    const after = await wait(`?wait=3&since=${encodeURIComponent(cursor)}`, tokens[P1.id]);
    assert.equal(after.json.changed, true);
    assert.notEqual(after.json.cursor, cursor);

    // Another user's cursor is unaffected.
    const other = await wait("?wait=0", tokens[P3.id]);
    const otherAgain = await wait(`?wait=0&since=${encodeURIComponent(String(other.json.cursor))}`, tokens[P3.id]);
    assert.equal(otherAgain.json.changed, false);
  });

  test("apps without server notifications are not live", async () => {
    const r = await wait("?wait=0", tokens.adminOnWpseemol, "wpseemol");
    assert.equal(r.status, 200);
    assert.equal(r.json.live, false);
  });
});

describe("tic-tac-toe record, history, shares + admin games", () => {
  const ttt = (p: { id: string }, path: string, opts: Opts = {}) =>
    call(`/v1/tictactoe${path}`, { level: "tictactoe", token: tokens[p.id], ...opts });
  const ago = (min: number) => new Date(Date.now() - min * 60_000);
  const ids: Record<string, string> = {};

  before(async () => {
    const make = (data: Parameters<typeof prisma.game.create>[0]["data"]) =>
      prisma.game.create({ data, select: { id: true } }).then((g) => g.id);
    // P1: win vs hard AI (5 moves), loss vs easy AI, draw vs P2 online, one active game.
    ids.win = await make({
      mode: "ai", status: "finished", aiPlaysAs: "O", aiDifficulty: "hard", playerXId: P1.id,
      board: "X,O,,X,O,,X,,", winner: "X", moveHistory: "[0,1,3,4,6]", finishedAt: ago(30),
    });
    ids.loss = await make({
      mode: "ai", status: "finished", aiPlaysAs: "O", aiDifficulty: "easy", playerXId: P1.id,
      board: "X,X,,O,O,O,X,,", winner: "O", moveHistory: "[0,3,1,4,6,5]", finishedAt: ago(20),
    });
    ids.draw = await make({
      mode: "pvp", status: "finished", playerXId: P1.id, playerOId: P2.id,
      board: "X,O,X,X,O,O,O,X,X", winner: "draw", moveHistory: "[0,1,2,4,3,5,7,6,8]", finishedAt: ago(10),
    });
    ids.active = await make({
      mode: "ai", status: "active", aiPlaysAs: "O", aiDifficulty: "medium", playerXId: P1.id,
      board: "X,,,,O,,,,", moveHistory: "[0,4]",
    });
    ids.stale = await make({
      mode: "ai", status: "active", aiPlaysAs: "O", aiDifficulty: "medium", playerXId: P3.id,
      board: ",,,,,,,,", moveHistory: "[]",
    });
    await prisma.game.update({ where: { id: ids.stale }, data: { updatedAt: new Date(Date.now() - 400 * 24 * 3600_000) } });
  });

  test("record: wins / losses / draws by difficulty and mode, streaks", async () => {
    const r = await ttt(P1, "/stats");
    assert.equal(r.status, 200);
    const rec = r.json.record as {
      overall: { played: number; wins: number; losses: number; draws: number; winRate: number };
      vsAi: Record<string, { played: number; wins: number; losses: number }>;
      online: { draws: number };
      currentStreak: { kind: string; count: number };
      bestWinStreak: number;
      fastestWin: number;
      hardUnbeaten: boolean;
      recent: string[];
    };
    assert.deepEqual(
      [rec.overall.played, rec.overall.wins, rec.overall.losses, rec.overall.draws, rec.overall.winRate],
      [3, 1, 1, 1, 33],
    );
    assert.equal(rec.vsAi.hard.wins, 1);
    assert.equal(rec.vsAi.easy.losses, 1);
    assert.equal(rec.online.draws, 1);
    assert.deepEqual(rec.currentStreak, { kind: "draw", count: 1 });
    assert.equal(rec.bestWinStreak, 1);
    assert.equal(rec.fastestWin, 5);
    assert.equal(rec.hardUnbeaten, true);
    assert.deepEqual(rec.recent, ["draw", "loss", "win"]);
    const p2 = (await ttt(P2, "/stats")).json.record as { overall: { played: number; draws: number } };
    assert.deepEqual([p2.overall.played, p2.overall.draws], [1, 1]);
  });

  test("history: finished games only, filters, pagination", async () => {
    const all = await ttt(P1, "/history");
    assert.equal(all.json.total, 3, "active game is not history");
    const games = all.json.games as { id: string; outcome: string; opponent: { kind: string; label: string } }[];
    assert.deepEqual(games.map((g) => g.id), [ids.draw, ids.loss, ids.win], "newest first");
    assert.equal(games[2].opponent.label, "AI · hard");
    assert.equal(games[0].opponent.kind, "player");
    assert.equal((games[0] as unknown as { opponent: { player: Record<string, unknown> } }).opponent.player.email, undefined);
    assert.deepEqual(((await ttt(P1, "/history?result=win")).json.games as { id: string }[]).map((g) => g.id), [ids.win]);
    assert.deepEqual(((await ttt(P1, "/history?result=loss")).json.games as { id: string }[]).map((g) => g.id), [ids.loss]);
    assert.equal((await ttt(P1, "/history?mode=ai&difficulty=hard")).json.total, 1);
    const paged = await ttt(P1, "/history?pageSize=2&page=2");
    assert.deepEqual([paged.json.pages, (paged.json.games as unknown[]).length], [2, 1]);
    for (const bad of ["result=lose", "pageSize=500", "page=0", "mode=chess", "difficulty=%3Cscript%3E"]) {
      assert.equal((await ttt(P1, `/history?${bad}`)).status, 400, bad);
    }
    assert.equal((await call("/v1/tictactoe/history", { level: "tictactoe" })).status, 401);
  });

  test("finished games are final: undo refused", async () => {
    const r = await ttt(P1, `/games/${ids.loss}/undo`, { method: "POST" });
    assert.equal(r.status, 400);
    const g = await prisma.game.findUnique({ where: { id: ids.loss } });
    assert.equal(g?.winner, "O", "loss stays on the record");
    const view = await ttt(P1, `/games/${ids.loss}`);
    assert.equal((view.json.game as { canUndo: boolean }).canUndo, false);
  });

  test("share a result: owner only, finished only, reused, public read, unpublish", async () => {
    assert.equal((await ttt(P1, `/games/${ids.active}/share`, { method: "POST" })).status, 400);
    assert.equal((await ttt(P3, `/games/${ids.win}/share`, { method: "POST" })).status, 404, "not a player");
    assert.equal((await ttt(P1, "/games/apitest_nope/share", { method: "POST" })).status, 404);

    const first = await ttt(P1, `/games/${ids.win}/share`, { method: "POST" });
    assert.equal(first.status, 201);
    const shareId = (first.json.share as { id: string }).id;
    const again = await ttt(P1, `/games/${ids.win}/share`, { method: "POST" });
    assert.equal((again.json.share as { id: string }).id, shareId, "same card reused");

    const pub = await call(`/v1/tictactoe/shares/${shareId}`, { level: "tictactoe" });
    assert.equal(pub.status, 200, "public, no login");
    const share = pub.json.share as { kind: string; data: { game: { outcome: string; aiDifficulty: string }; owner: Record<string, unknown> } };
    assert.equal(share.kind, "game");
    assert.equal(share.data.game.outcome, "win");
    assert.equal(share.data.game.aiDifficulty, "hard");
    assert.equal(share.data.owner.email, undefined, "no contact details in public cards");

    assert.equal((await ttt(P2, `/shares/${shareId}`, { method: "DELETE" })).status, 404, "not yours");
    assert.equal((await ttt(P1, `/shares/${shareId}`, { method: "DELETE" })).status, 200);
    assert.equal((await call(`/v1/tictactoe/shares/${shareId}`, { level: "tictactoe" })).status, 404);
    assert.equal((await call(`/v1/tictactoe/shares/${encodeURIComponent("' OR 1=1 --")}`, { level: "tictactoe" })).status, 404);
  });

  test("share my record: snapshot frozen at share time", async () => {
    assert.equal((await ttt(P3, "/stats/share", { method: "POST" })).status, 400, "nothing played yet");
    const r = await ttt(P1, "/stats/share", { method: "POST" });
    assert.equal(r.status, 201);
    const id = (r.json.share as { id: string }).id;
    const mine = await ttt(P1, "/shares");
    assert.ok((mine.json.shares as { id: string }[]).some((s) => s.id === id));
    const pub = await call(`/v1/tictactoe/shares/${id}`, { level: "tictactoe" });
    assert.equal((pub.json.share as { data: { record: { overall: { played: number } } } }).data.record.overall.played, 3);
  });

  test("admin players: leaderboard wins + click-through record", async () => {
    const admin = (path: string) => call(`/v1/admin-dashboard${path}`, { token: tokens.admin });
    assert.equal((await call("/v1/admin-dashboard/games/players", { token: tokens.user })).status, 403);

    const board = await admin(`/games/players?q=${encodeURIComponent(P1.email)}`);
    assert.equal(board.status, 200);
    const rows = board.json.players as { player: { id: string; email: string }; played: number; wins: number; losses: number; draws: number; aiWins: number; winRate: number }[];
    const p1 = rows.find((r) => r.player.id === P1.id)!;
    assert.deepEqual([p1.played, p1.wins, p1.losses, p1.draws, p1.aiWins, p1.winRate], [3, 1, 1, 1, 1, 33]);
    assert.equal(p1.player.email, P1.email, "admin sees the email");

    for (const sort of ["wins", "played", "winRate", "recent"]) {
      assert.equal((await admin(`/games/players?sort=${sort}`)).status, 200, sort);
    }
    for (const bad of ["sort=evil", "pageSize=1000", "page=0"]) {
      assert.equal((await admin(`/games/players?${bad}`)).status, 400, bad);
    }
    const hostile = await admin(`/games/players?q=${encodeURIComponent("%' OR 1=1 --")}`);
    assert.equal(hostile.status, 200);
    assert.equal(hostile.json.total, 0, "search is a literal match");

    const detail = await admin(`/games/players/${P1.id}`);
    assert.equal(detail.status, 200);
    assert.equal((detail.json.record as { overall: { wins: number } }).overall.wins, 1);
    assert.equal((detail.json.recent as unknown[]).length, 3);
    assert.equal(detail.json.unfinished, 1);
    assert.equal((await admin("/games/players/apitest_nobody")).status, 404);
    assert.equal((await admin(`/games/players/${encodeURIComponent("<script>")}`)).status, 404);
  });

  test("admin games: gate, list + filters, delete, bulk, cleanup", async () => {
    const admin = (path: string, opts: Opts = {}) => call(`/v1/admin-dashboard${path}`, { token: tokens.admin, ...opts });
    assert.equal((await call("/v1/admin-dashboard/games", { token: tokens.user })).status, 403);
    assert.equal((await call("/v1/admin-dashboard/games", { level: "tictactoe", token: tokens[P1.id] })).status, 403);

    const list = await admin(`/games?q=${encodeURIComponent(P1.email)}&pageSize=100`);
    assert.equal(list.status, 200);
    const found = (list.json.games as { id: string; playerX: { email: string } | null }[]).map((g) => g.id);
    for (const k of ["win", "loss", "draw", "active"]) assert.ok(found.includes(ids[k]), k);
    assert.ok(typeof (list.json.summary as { byStatus: Record<string, number> }).byStatus.finished === "number");
    assert.equal((await admin("/games?status=nope")).status, 400);
    assert.equal((await admin("/games?pageSize=1000")).status, 400);

    // Cleanup is only dry-run here: a real run would also hit old games in the shared dev DB.
    const dry = await admin("/games/cleanup", { method: "POST", body: { olderThanDays: 365, statuses: ["active"], dryRun: true } });
    assert.ok((dry.json.matched as number) >= 1);
    assert.ok(await prisma.game.findUnique({ where: { id: ids.stale } }), "dry run keeps it");
    assert.equal((await admin("/games/cleanup", { method: "POST", body: { olderThanDays: 0, statuses: ["active"] } })).status, 400);
    assert.equal((await admin("/games/cleanup", { method: "POST", body: { olderThanDays: 365, statuses: ["deleted"] } })).status, 400);
    const bulk = await admin("/games/bulk-delete", { method: "POST", body: { ids: [ids.stale, ids.active] } });
    assert.equal(bulk.json.deleted, 2);
    assert.equal((await admin("/games/bulk-delete", { method: "POST", body: { ids: [] } })).status, 400);
    assert.equal((await admin("/games/bulk-delete", { method: "POST", body: { ids: ["'; DROP TABLE \"Game\"; --"] } })).status, 400);

    // Shares of a deleted game go with it.
    const share = await ttt(P1, `/games/${ids.draw}/share`, { method: "POST" });
    const shareId = (share.json.share as { id: string }).id;
    assert.equal((await admin(`/games/${ids.draw}`, { method: "DELETE" })).status, 200);
    assert.equal((await admin(`/games/${ids.draw}`, { method: "DELETE" })).status, 404);
    assert.equal((await call(`/v1/tictactoe/shares/${shareId}`, { level: "tictactoe" })).status, 404);
  });
});

describe("tic-tac-toe friend invite links", () => {
  const ttt = (p: { id: string }, path: string, opts: Opts = {}) =>
    call(`/v1/tictactoe${path}`, { level: "tictactoe", token: tokens[p.id], ...opts });

  before(async () => {
    await prisma.friendship.deleteMany({
      where: { OR: [{ fromUserId: { in: [P1.id, P2.id, P3.id] } }, { toUserId: { in: [P1.id, P2.id, P3.id] } }] },
    });
  });
  after(async () => {
    await prisma.friendInviteLink.deleteMany({ where: { userId: { in: TEST_IDS } } });
  });

  test("my link: login required, stable, public lookup shows a card only", async () => {
    assert.equal((await call("/v1/tictactoe/friend-link", { level: "tictactoe" })).status, 401);
    const a = await ttt(P1, "/friend-link");
    const b = await ttt(P1, "/friend-link");
    const code = (a.json.link as { code: string }).code;
    assert.match(code, /^[A-Za-z0-9_-]{8,24}$/);
    assert.equal((b.json.link as { code: string }).code, code, "same link every time");

    const pub = await call(`/v1/tictactoe/friend-link/${code}`, { level: "tictactoe" });
    assert.equal(pub.status, 200, "no login needed to see who invited you");
    const from = pub.json.from as Record<string, unknown>;
    assert.equal(from.id, P1.id);
    assert.equal(from.email, undefined);
  });

  test("accept: friends at once, owner notified, idempotent, not your own", async () => {
    const code = ((await ttt(P1, "/friend-link")).json.link as { code: string }).code;
    assert.equal((await ttt(P1, `/friend-link/${code}/accept`, { method: "POST" })).status, 400, "own link");
    assert.equal((await call(`/v1/tictactoe/friend-link/${code}/accept`, { level: "tictactoe", method: "POST" })).status, 401);

    const r = await ttt(P2, `/friend-link/${code}/accept`, { method: "POST" });
    assert.equal(r.status, 201);
    assert.equal(r.json.status, "friends");
    const f = await prisma.friendship.findFirst({ where: { fromUserId: P1.id, toUserId: P2.id } });
    assert.equal(f?.status, "accepted");
    const n = await prisma.notification.findFirst({ where: { userId: P1.id, actorId: P2.id, type: "friend_accepted" } });
    assert.ok(n, "inviter gets a notification");

    const again = await ttt(P2, `/friend-link/${code}/accept`, { method: "POST" });
    assert.equal(again.json.status, "already");
    assert.equal(((await ttt(P1, "/friend-link")).json.link as { uses: number }).uses, 1, "counts one join");
  });

  test("a pending request between them becomes a friendship", async () => {
    await ttt(P3, "/friends", { method: "POST", body: { userId: P1.id } });
    const code = ((await ttt(P1, "/friend-link")).json.link as { code: string }).code;
    assert.equal((await ttt(P3, `/friend-link/${code}/accept`, { method: "POST" })).status, 201);
    const rows = await prisma.friendship.findMany({
      where: { OR: [{ fromUserId: P1.id, toUserId: P3.id }, { fromUserId: P3.id, toUserId: P1.id }] },
    });
    assert.deepEqual(rows.map((x) => x.status), ["accepted"], "one row, accepted");
  });

  test("reset: old link stops working; bad codes are 404", async () => {
    const old = ((await ttt(P1, "/friend-link")).json.link as { code: string }).code;
    const fresh = ((await ttt(P1, "/friend-link/reset", { method: "POST" })).json.link as { code: string }).code;
    assert.notEqual(fresh, old);
    assert.equal((await call(`/v1/tictactoe/friend-link/${old}`, { level: "tictactoe" })).status, 404);
    assert.equal((await ttt(P2, `/friend-link/${old}/accept`, { method: "POST" })).status, 404);
    for (const bad of ["x", encodeURIComponent("<script>alert(1)</script>"), encodeURIComponent("' OR 1=1 --"), "a".repeat(80)]) {
      assert.equal((await call(`/v1/tictactoe/friend-link/${bad}`, { level: "tictactoe" })).status, 404, bad.slice(0, 20));
    }
  });
});

describe("tic-tac-toe games, ai_channel, play-requests, invites + search gates", () => {
  const INVITEE = { id: "apitest_inv", email: "apitest-inv@example.test", googleId: "apitest_gid_inv" };
  const ttt = (p: { id: string }, path: string, opts: Opts = {}) =>
    call(`/v1/tictactoe${path}`, { level: "tictactoe", token: tokens[p.id], ...opts });

  before(async () => {
    await prisma.user.deleteMany({ where: { id: INVITEE.id } });
    // Ensure P1–P2 and P1–P3 are accepted friends for challenge tests.
    for (const other of [P2, P3]) {
      const existing = await prisma.friendship.findFirst({
        where: { OR: [{ fromUserId: P1.id, toUserId: other.id }, { fromUserId: other.id, toUserId: P1.id }] },
      });
      if (existing) {
        await prisma.friendship.update({ where: { id: existing.id }, data: { status: "accepted" } });
      } else {
        await prisma.friendship.create({ data: { fromUserId: P1.id, toUserId: other.id, status: "accepted" } });
      }
    }
    tokens[USER.id] = (await createLoginSession({ userId: USER.id, level: "tictactoe" })).token;
  });

  after(async () => {
    await prisma.user.updateMany({ where: { id: P3.id }, data: { disabledAt: null } });
    await prisma.game.deleteMany({
      where: { OR: [{ playerXId: INVITEE.id }, { playerOId: INVITEE.id }] },
    });
    await prisma.session.deleteMany({ where: { userId: INVITEE.id } });
    await prisma.user.deleteMany({ where: { id: INVITEE.id } });
  });

  test("vs AI: create, hostile move validation, outsider gate, undo, resign", async () => {
    assert.equal((await call("/v1/tictactoe/games", { level: "tictactoe", method: "POST", body: { mode: "ai" } })).status, 401);
    assert.equal((await ttt(P1, "/games", { method: "POST", body: { mode: "ai", difficulty: "impossible" } })).status, 400);
    assert.equal((await ttt(P1, "/games", { method: "POST", body: { mode: "ai", extra: 1 } })).status, 400);

    // Resigning a 0-move AI table marks it abandoned without counting a loss.
    const untouched = ((await ttt(P1, "/games", { method: "POST", body: { mode: "ai", difficulty: "easy" } })).json.game as { id: string }).id;
    const left = await ttt(P1, `/games/${untouched}/resign`, { method: "POST" });
    assert.equal(left.status, 200);
    assert.equal((left.json.game as { status: string; winner: string | null }).status, "abandoned");
    assert.equal((left.json.game as { winner: string | null }).winner, null);

    const created = await ttt(P1, "/games", { method: "POST", body: { mode: "ai", difficulty: "hard" } });
    assert.equal(created.status, 201);
    const gid = (created.json.game as { id: string }).id;

    // Outsider cannot read, move, undo, or resign P1's private AI game.
    assert.equal((await ttt(P2, `/games/${gid}`)).status, 403);
    assert.equal((await ttt(P2, `/games/${gid}/move`, { method: "POST", body: { index: 0 } })).status, 403);
    assert.equal((await ttt(P2, `/games/${gid}/undo`, { method: "POST" })).status, 403);
    assert.equal((await ttt(P2, `/games/${gid}/resign`, { method: "POST" })).status, 403);

    // Hostile move inputs rejected with 400; unknown/SQLi game ids rejected with 404.
    for (const bad of [{ index: -1 }, { index: 9 }, { index: 1.5 }, { index: "0" }, { index: 0, cheat: true }, {}]) {
      assert.equal((await ttt(P1, `/games/${gid}/move`, { method: "POST", body: bad })).status, 400);
    }
    assert.equal((await ttt(P1, "/games/apitest_missing/move", { method: "POST", body: { index: 0 } })).status, 404);
    assert.equal((await ttt(P1, `/games/${encodeURIComponent("' OR 1=1 --")}/move`, { method: "POST", body: { index: 0 } })).status, 404);

    // Valid move triggers AI reply; undo restores empty board; resign after a move forfeits to O.
    const moved = await ttt(P1, `/games/${gid}/move`, { method: "POST", body: { index: 4 } });
    assert.equal(moved.status, 200);
    const afterMove = moved.json.game as { moveHistory: number[]; canUndo: boolean };
    assert.equal(afterMove.moveHistory.length, 2);
    assert.equal(afterMove.canUndo, true);

    const undone = await ttt(P1, `/games/${gid}/undo`, { method: "POST" });
    assert.equal(undone.status, 200);
    assert.equal((undone.json.game as { moveHistory: number[] }).moveHistory.length, 0);

    await ttt(P1, `/games/${gid}/move`, { method: "POST", body: { index: 0 } });
    const forfeited = await ttt(P1, `/games/${gid}/resign`, { method: "POST" });
    assert.equal(forfeited.status, 200);
    assert.equal((forfeited.json.game as { status: string; winner: string }).status, "finished");
    assert.equal((forfeited.json.game as { winner: string }).winner, "O");
    assert.equal((await ttt(P1, `/games/${gid}/resign`, { method: "POST" })).status, 400, "already over");
  });

  test("ai_channel: 2nd player claims O seat cleanly (aiPlaysAs cleared) and both play live", async () => {
    const opened = await ttt(P1, "/games", { method: "POST", body: { mode: "ai_channel" } });
    assert.equal(opened.status, 201);
    const openGame = opened.json.game as { id: string; aiPlaysAs: string | null; playerX: { id: string }; playerO: { id: string } | null };
    assert.equal(openGame.playerX.id, P1.id);
    assert.equal(openGame.playerO, null);
    assert.equal(openGame.aiPlaysAs, "O");

    const joined = await ttt(P2, "/games", { method: "POST", body: { mode: "ai_channel" } });
    assert.equal(joined.status, 200);
    const g = joined.json.game as { id: string; aiPlaysAs: string | null; playerX: { id: string }; playerO: { id: string } | null; turn: string };
    assert.equal(g.id, openGame.id, "P2 joins P1's open channel table");
    assert.equal(g.playerO?.id, P2.id);
    assert.equal(g.aiPlaysAs, null, "human seat clears aiPlaysAs so P2 can play O");

    // Undo is forbidden in ai_channel.
    assert.equal((await ttt(P1, `/games/${g.id}/undo`, { method: "POST" })).status, 400);

    // P2 cannot move out of turn; P1 plays X -> P2 plays O -> X wins 0,1,2.
    assert.equal((await ttt(P2, `/games/${g.id}/move`, { method: "POST", body: { index: 3 } })).status, 400, "X's turn");
    assert.equal((await ttt(P1, `/games/${g.id}/move`, { method: "POST", body: { index: 0 } })).status, 200);
    assert.equal((await ttt(P2, `/games/${g.id}/move`, { method: "POST", body: { index: 3 } })).status, 200, "P2 moves O without AI blocking");
    assert.equal((await ttt(P1, `/games/${g.id}/move`, { method: "POST", body: { index: 1 } })).status, 200);
    assert.equal((await ttt(P2, `/games/${g.id}/move`, { method: "POST", body: { index: 4 } })).status, 200);
    const win = await ttt(P1, `/games/${g.id}/move`, { method: "POST", body: { index: 2 } });
    assert.equal((win.json.game as { status: string; winner: string }).status, "finished");
    assert.equal((win.json.game as { winner: string }).winner, "X");

    // History records human opponent (not AI) for this channel match.
    const hist = await ttt(P1, "/history?mode=ai_channel");
    const row = (hist.json.games as { id: string; opponent: { kind: string; player: { id: string } | null } }[]).find((x) => x.id === g.id);
    assert.equal(row?.opponent.kind, "player");
    assert.equal(row?.opponent.player?.id, P2.id);
  });

  test("play-requests: gates, dedup, cancel, decline, mutual auto-match + notifications", async () => {
    assert.equal((await ttt(P1, "/play-requests", { method: "POST", body: { userId: P1.id } })).status, 400, "self");
    assert.equal((await ttt(P1, "/play-requests", { method: "POST", body: { userId: "apitest_missing" } })).status, 404);
    assert.equal((await ttt(USER, "/play-requests", { method: "POST", body: { userId: P1.id } })).status, 403, "not friends");

    // Send challenge P1 -> P2, check dedup + notification + cancel.
    const sent = await ttt(P1, "/play-requests", { method: "POST", body: { userId: P2.id } });
    assert.equal(sent.status, 201);
    const reqId = (sent.json.request as { id: string }).id;

    const dup = await ttt(P1, "/play-requests", { method: "POST", body: { userId: P2.id } });
    assert.equal(dup.status, 200);
    assert.equal(dup.json.already, true);
    assert.equal((dup.json.request as { id: string }).id, reqId, "no duplicate spam row");

    const p2Notifs = await ttt(P2, "/notifications");
    assert.ok((p2Notifs.json.notifications as { type: string }[]).some((n) => n.type === "play_request"));

    assert.equal((await ttt(P2, `/play-requests/${reqId}`, { method: "DELETE" })).status, 404, "recipient can't DELETE");
    assert.equal((await ttt(P1, `/play-requests/${reqId}`, { method: "DELETE" })).status, 200, "sender cancels");

    // Decline flow: P1 -> P2, P2 declines.
    const sent2 = await ttt(P1, "/play-requests", { method: "POST", body: { userId: P2.id } });
    const reqId2 = (sent2.json.request as { id: string }).id;
    assert.equal((await ttt(P2, `/play-requests/${reqId2}/decline`, { method: "POST" })).status, 200);

    // Mutual challenge: P1 challenges P2, then P2 challenges P1 -> starts PvP game right away!
    await ttt(P1, "/play-requests", { method: "POST", body: { userId: P2.id } });
    const mutual = await ttt(P2, "/play-requests", { method: "POST", body: { userId: P1.id } });
    assert.equal(mutual.status, 200);
    assert.equal(mutual.json.matched, true);
    assert.equal((mutual.json.game as { mode: string; status: string }).mode, "pvp");

    // Idempotent accept: P1 -> P3, P3 accepts twice -> same game returned both times.
    const sent3 = await ttt(P1, "/play-requests", { method: "POST", body: { userId: P3.id } });
    const reqId3 = (sent3.json.request as { id: string }).id;
    const acc1 = await ttt(P3, `/play-requests/${reqId3}/accept`, { method: "POST" });
    const acc2 = await ttt(P3, `/play-requests/${reqId3}/accept`, { method: "POST" });
    assert.equal(acc1.status, 200);
    assert.equal(acc2.status, 200);
    assert.equal(acc2.json.already, true);
    assert.equal((acc1.json.game as { id: string }).id, (acc2.json.game as { id: string }).id);
  });

  test("email invites: existing friendship upgrade (no P2002), repeat accept returns game, wrong email 403", async () => {
    assert.equal((await ttt(P1, "/invites", { method: "POST", body: { email: P1.email } })).status, 400, "self");
    assert.equal((await ttt(P1, "/invites", { method: "POST", body: { email: P2.email } })).status, 409, "existing user");
    assert.equal((await ttt(P1, "/invites", { method: "POST", body: { email: "not-an-email" } })).status, 400);

    const created = await ttt(P1, "/invites", { method: "POST", body: { email: INVITEE.email } });
    assert.equal(created.status, 201);
    const inviteRow = await prisma.gameInvite.findFirstOrThrow({ where: { email: INVITEE.email } });
    const token = inviteRow.token;

    // Public peek works without login and hides inviter's email.
    const peek = await call(`/v1/tictactoe/invites/${token}`, { level: "tictactoe" });
    assert.equal(peek.status, 200);
    assert.equal(((peek.json.invite as { from: Record<string, unknown> }).from).email, undefined);

    // Invitee registers via Google AND sends a pending friend request BEFORE clicking the email invite link.
    await prisma.user.create({
      data: { id: INVITEE.id, email: INVITEE.email, googleId: INVITEE.googleId, name: "Invitee Test" },
    });
    tokens[INVITEE.id] = (await createLoginSession({ userId: INVITEE.id, level: "tictactoe" })).token;
    await ttt(INVITEE, "/friends", { method: "POST", body: { userId: P1.id } });

    // Wrong Gmail account cannot accept.
    assert.equal((await ttt(P2, `/invites/${token}/accept`, { method: "POST" })).status, 403);

    // Invitee accepts: pending friendship upgrades cleanly (no P2002) and game activates.
    const acc1 = await ttt(INVITEE, `/invites/${token}/accept`, { method: "POST" });
    assert.equal(acc1.status, 200);
    const g1 = acc1.json.game as { id: string; status: string; playerO: { id: string } };
    assert.equal(g1.status, "active");
    assert.equal(g1.playerO.id, INVITEE.id);

    // Repeat accept returns the same `game` object (so frontend router.push(data.game.id) never crashes) and wrong user still gets 403.
    const acc2 = await ttt(INVITEE, `/invites/${token}/accept`, { method: "POST" });
    assert.equal(acc2.status, 200);
    assert.equal(acc2.json.already, true);
    assert.equal((acc2.json.game as { id: string }).id, g1.id);
    assert.equal((await ttt(P2, `/invites/${token}/accept`, { method: "POST" })).status, 403);
  });

  test("disabled accounts are hidden from search and blocked from challenges", async () => {
    await prisma.user.update({ where: { id: P3.id }, data: { disabledAt: new Date() } });
    const search = await ttt(P1, "/users/search?q=apitest");
    assert.equal(search.status, 200);
    const ids = (search.json.users as { user: { id: string } }[]).map((u) => u.user.id);
    assert.ok(!ids.includes(P3.id), "disabled account excluded from player search");
    assert.equal((await ttt(P1, "/play-requests", { method: "POST", body: { userId: P3.id } })).status, 404);
    await prisma.user.update({ where: { id: P3.id }, data: { disabledAt: null } });
  });
});

describe("sudoku championship (easy/medium/hard tables, 3-mistake disqualify, winner ad)", () => {
  const sdk = (who: { id: string }, path: string, opts: Opts = {}) =>
    call(`/v1/sudoku${path}`, { level: "sudoku", token: tokens[`sdk_${who.id}`], ...opts });

  before(async () => {
    tokens[`sdk_${P1.id}`] = (await createLoginSession({ userId: P1.id, level: "sudoku" })).token;
    tokens[`sdk_${P2.id}`] = (await createLoginSession({ userId: P2.id, level: "sudoku" })).token;
  });

  test("gate: wrong AppLevel → 403, missing auth on writes → 401, malformed id → 404", async () => {
    assert.equal((await call("/v1/sudoku/arena", { level: "tictactoe" })).status, 403);
    assert.equal((await call("/v1/sudoku/games/start", { level: "sudoku", method: "POST", body: { difficulty: "easy" } })).status, 401);
    assert.equal((await sdk(P1, "/games/bad<id>/move", { method: "POST", body: { cellIndex: 0, value: 0 } })).status, 404);
    assert.equal((await sdk(P1, "/games/apitest_unknown_game/move", { method: "POST", body: { cellIndex: 0, value: 0 } })).status, 404);
  });

  test("arena seeds verified easy/medium/hard puzzle tables without leaking solutionGrid", async () => {
    const res = await call("/v1/sudoku/arena", { level: "sudoku" });
    assert.equal(res.status, 200);
    const counts = res.json.puzzleBank as { easy: number; medium: number; hard: number };
    assert.ok(counts.easy > 0 && counts.medium > 0 && counts.hard > 0, "all three tables seeded");
    assert.ok(!res.text.includes("solutionGrid"), "solutionGrid never exposed");
  });

  test("first-time player rules acknowledgement sets rulesSeenAt", async () => {
    const beforeArena = await sdk(P1, "/arena");
    assert.equal((beforeArena.json.myStanding as { rulesSeenAt: string | null }).rulesSeenAt, null);

    const ack = await sdk(P1, "/rules-ack", { method: "POST", body: {} });
    assert.equal(ack.status, 200);
    assert.ok(ack.json.rulesSeenAt);

    const afterArena = await sdk(P1, "/arena");
    assert.ok((afterArena.json.myStanding as { rulesSeenAt: string | null }).rulesSeenAt);
  });

  test("3 wrong placements disqualify the board with 0 Championship points", async () => {
    const started = await sdk(P1, "/games/start", { method: "POST", body: { difficulty: "easy" } });
    assert.equal(started.status, 201);
    const g = started.json.game as { id: string; initialGrid: string };

    // Hostile input rejected with 400 JSON
    assert.equal((await sdk(P1, `/games/${g.id}/move`, { method: "POST", body: { cellIndex: 99, value: 1 } })).status, 400);
    assert.equal((await sdk(P2, `/games/${g.id}/move`, { method: "POST", body: { cellIndex: 0, value: 0 } })).status, 404, "ownership enforced");

    const dbGame = await prisma.sudokuGame.findUniqueOrThrow({ where: { id: g.id } });
    const emptyIdx = g.initialGrid.indexOf("0");
    const trueDigit = Number(dbGame.solutionGrid[emptyIdx]);
    const wrongDigit = trueDigit === 9 ? 1 : trueDigit + 1;

    const m1 = await sdk(P1, `/games/${g.id}/move`, { method: "POST", body: { cellIndex: emptyIdx, value: wrongDigit } });
    assert.equal(m1.json.incorrect, true);
    const m2 = await sdk(P1, `/games/${g.id}/move`, { method: "POST", body: { cellIndex: emptyIdx, value: wrongDigit } });
    assert.equal(m2.json.incorrect, true);
    const m3 = await sdk(P1, `/games/${g.id}/move`, { method: "POST", body: { cellIndex: emptyIdx, value: wrongDigit } });
    assert.equal(m3.json.disqualified, true);
    const ended = m3.json.game as { status: string; mistakes: number; pointsAwarded: number; disqualifyReason: string };
    assert.equal(ended.status, "disqualified");
    assert.equal(ended.mistakes, 3);
    assert.equal(ended.pointsAwarded, 0);
    assert.equal(ended.disqualifyReason, "three_mistakes");
  });

  test("clean human-speed solve awards Championship points, updates monthly/yearly leaderboard & profile", async () => {
    const started = await sdk(P1, "/games/start", { method: "POST", body: { difficulty: "medium" } });
    assert.equal(started.status, 201);
    const g = started.json.game as { id: string; initialGrid: string };
    const dbGame = await prisma.sudokuGame.findUniqueOrThrow({ where: { id: g.id } });

    const empties: number[] = [];
    for (let i = 0; i < 81; i++) {
      if (g.initialGrid[i] === "0") empties.push(i);
    }
    const lastEmpty = empties[empties.length - 1]!;
    const almostSolved = dbGame.solutionGrid.slice(0, lastEmpty) + "0" + dbGame.solutionGrid.slice(lastEmpty + 1);
    await prisma.sudokuGame.update({
      where: { id: g.id },
      data: {
        currentGrid: almostSolved,
        moveCount: empties.length - 1,
        startedAt: new Date(Date.now() - 95_000),
      },
    });

    const fin = await sdk(P1, `/games/${g.id}/move`, {
      method: "POST",
      body: { cellIndex: lastEmpty, value: Number(dbGame.solutionGrid[lastEmpty]) },
    });
    assert.equal(fin.status, 200);
    const solvedGame = fin.json.game as { status: string; pointsAwarded: number };
    assert.equal(solvedGame.status, "solved");
    assert.ok(solvedGame.pointsAwarded >= 200, "awarded medium Championship points");

    const arena = await sdk(P1, "/arena");
    const monthly = arena.json.monthlyLeaderboard as { player: { id: string }; totalPoints: number }[];
    assert.ok(monthly.some((r) => r.player.id === P1.id && r.totalPoints >= 200));

    const prof = await call(`/v1/sudoku/users/${P2.id}`, { level: "sudoku" });
    assert.equal(prof.status, 200);
    assert.equal((prof.json.profile as Record<string, unknown>).email, null, "public profile hides private email");
  });

  test("monthly champion Winner Ad: non-winner 403, XSS/javascript: rejected, live ad visible on other sites", async () => {
    // Non-champion cannot submit Winner Ad
    assert.equal(
      (await sdk(P2, "/winner-ad", {
        method: "POST",
        body: {
          awardId: "apitest_no_award",
          headline: "Test Studio",
          body: "Valid description text here",
          url: "https://example.com",
        },
      })).status,
      403,
    );

    const award = await prisma.sudokuChampionAward.create({
      data: {
        id: "apitest_sdk_award",
        periodType: "month",
        periodKey: "2099-01",
        winnerUserId: P1.id,
        totalPoints: 1200,
        solvesCount: 5,
        hardSolvesCount: 2,
        disqualifiedCount: 0,
        totalDurationSec: 400,
        rewardType: "winner_ad",
        rewardSummary: "30-day Free Winner Ad",
        adExpiresAt: new Date(Date.now() + 30 * 86_400_000),
      },
    });

    // Wrong owner gets 403
    assert.equal(
      (await sdk(P2, "/winner-ad", {
        method: "POST",
        body: {
          awardId: award.id,
          headline: "Hijack attempt",
          body: "Trying to claim someone else's award",
          url: "https://example.com",
        },
      })).status,
      403,
    );

    // Hostile input rejected (javascript: URL and <script>)
    assert.equal(
      (await sdk(P1, "/winner-ad", {
        method: "POST",
        body: {
          awardId: award.id,
          headline: "Good headline",
          body: "Good body description here",
          url: "javascript:alert(1)",
        },
      })).status,
      400,
    );
    assert.equal(
      (await sdk(P1, "/winner-ad", {
        method: "POST",
        body: {
          awardId: award.id,
          headline: "<script>bad</script>",
          body: "Good body description here",
          url: "https://example.com",
        },
      })).status,
      400,
    );

    // Valid Winner Ad succeeds and enters ecosystem ad pool
    const pub = await sdk(P1, "/winner-ad", {
      method: "POST",
      body: {
        awardId: award.id,
        headline: "P1 Sudoku Champion Portfolio",
        body: "Crowned Sudoku Monthly Champion — explore our web engineering work.",
        cta: "Visit site",
        url: "https://example.com/champion",
        design: "signal",
      },
    });
    assert.equal(pub.status, 200);
    const adId = (pub.json.ad as { id: string }).id;
    createdAdIds.push(adId);

    // Notifications include the live winner ad notice
    const notifs = await sdk(P1, "/notifications");
    assert.equal(notifs.status, 200);
    assert.ok((notifs.json.notifications as { type: string }[]).some((n) => n.type === "sudoku_winner_ad_live"));

    // Expired ad is automatically filtered out from GET /v1/ads
    await prisma.ad.update({
      where: { id: adId },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    const adsFeed = await call("/v1/ads?limit=200", { level: "tictactoe" });
    assert.equal(adsFeed.status, 200);
    const feedIds = (adsFeed.json.ads as { id: string }[]).map((a) => a.id);
    assert.ok(!feedIds.includes(adId), "expired winner ad is excluded from ecosystem feed");
  });
});

describe("wpSketch cloud projects (/v1/sketch/projects)", () => {
  const sketchTokens: Record<string, string> = {};
  const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1]);
  const doc = (width = 640, height = 480) => ({
    version: 1,
    name: "Poster",
    width,
    height,
    layers: [{ id: "layer_bg", name: "Background", kind: "raster" }],
  });

  before(async () => {
    sketchTokens.p1 = (await createLoginSession({ userId: P1.id, level: "wpseemol" })).token;
    sketchTokens.p2 = (await createLoginSession({ userId: P2.id, level: "wpseemol" })).token;
  });

  function form(opts: { name?: string; file?: Uint8Array | null; thumb?: Uint8Array | null } = {}) {
    const f = new FormData();
    if (opts.name !== undefined) f.append("name", opts.name);
    const file = opts.file === undefined ? new Uint8Array(gzipSync(JSON.stringify(doc()))) : opts.file;
    if (file) f.append("file", new Blob([file], { type: "application/gzip" }), "project.json.gz");
    const thumb = opts.thumb === undefined ? JPEG : opts.thumb;
    if (thumb) f.append("thumb", new Blob([thumb], { type: "image/jpeg" }), "thumb.jpg");
    return f;
  }

  async function sk(
    path: string,
    opts: { token?: string; method?: string; form?: FormData; level?: AppLevel; body?: unknown } = {},
  ) {
    const level = opts.level ?? "wpseemol";
    const headers: Record<string, string> = {
      Origin: ORIGIN,
      "X-App-Level": level,
      "X-Api-Public-Key": expectedPublicKey(level) ?? "",
    };
    if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
    let body: BodyInit | undefined = opts.form;
    if (opts.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(opts.body);
    }
    const res = await fetch(`${base}/v1/sketch/projects${path}`, {
      method: opts.method ?? (body ? "POST" : "GET"),
      headers,
      body,
    });
    const buf = Buffer.from(await res.arrayBuffer());
    let json: Record<string, unknown> = {};
    try {
      json = JSON.parse(buf.toString("utf8"));
    } catch {
      /* binary */
    }
    return { status: res.status, json, buf, type: res.headers.get("content-type") || "" };
  }

  test("gates: login, app level, bad / unknown ids", async () => {
    assert.equal((await sk("")).status, 401);
    assert.equal((await sk("", { token: sketchTokens.p1, level: "tictactoe" })).status, 403);
    for (const method of ["GET", "PATCH", "DELETE"]) {
      const path = method === "GET" ? "/x'%20OR%201=1/file" : "/x'%20OR%201=1";
      const bad = await sk(path, { token: sketchTokens.p1, method, body: method === "PATCH" ? { name: "a" } : undefined });
      assert.equal(bad.status, 404, `${method} malformed id`);
    }
    const unknown = await sk("/apitest_nope/file", { token: sketchTokens.p1 });
    assert.equal(unknown.status, 404);
    assert.equal(unknown.json.ok, false);
    assert.equal((await sk("/apitest_nope", { token: sketchTokens.p1, method: "PUT", form: form({ name: "x" }) })).status, 404);
    assert.equal((await sk("/apitest_nope", { token: sketchTokens.p1, method: "DELETE" })).status, 404);
  });

  test("hostile input is rejected with JSON errors", async () => {
    const t = sketchTokens.p1;
    const cases: [string, FormData][] = [
      ["script name", form({ name: "<script>alert(1)</script>" })],
      ["missing name", form({})],
      ["10k name", form({ name: "a".repeat(10_000) })],
      ["not gzip", form({ name: "x", file: new TextEncoder().encode(JSON.stringify(doc())) })],
      ["gzip but not a document", form({ name: "x", file: new Uint8Array(gzipSync("'; DROP TABLE \"User\"; --")) })],
      ["huge canvas", form({ name: "x", file: new Uint8Array(gzipSync(JSON.stringify(doc(99_999, 10)))) })],
      ["thumb not an image", form({ name: "x", thumb: new TextEncoder().encode("<svg onload=alert(1)>hello world") })],
      ["no thumb", form({ name: "x", thumb: null })],
    ];
    for (const [label, f] of cases) {
      const r = await sk("", { token: t, form: f });
      assert.equal(r.status, 400, label);
      assert.equal(r.json.ok, false, label);
      assert.equal(typeof r.json.error, "string", label);
    }
    const json = await sk("", { token: t, body: { name: "x" } });
    assert.equal(json.status, 400);
    assert.equal(((await sk("", { token: t })).json.projects as unknown[]).length, 0);
  });

  test("Google login can return to wpSketch only via the allow-listed app", async () => {
    const google = (q: string) =>
      fetch(`${base}/v1/auth/google?${q}`, {
        redirect: "manual",
        headers: { Origin: ORIGIN, "X-App-Level": "wpseemol", "X-Api-Public-Key": expectedPublicKey("wpseemol") ?? "" },
      });
    const ok = await google("level=wpseemol&app=sketch");
    if (ok.status === 503) return; // Google not configured on this machine
    assert.equal(ok.status, 302);
    assert.equal((await google("level=wpseemol&app=https://evil.example")).status, 400);
    assert.equal((await google("level=tictactoe&app=sketch")).status, 400);
  });

  test("generic upload route refuses the sketch folder", async () => {
    const f = new FormData();
    f.append("file", new Blob([JPEG], { type: "image/jpeg" }), "x.jpg");
    const r = await fetch(`${base}/v1/uploads/sketch-projects`, {
      method: "POST",
      headers: {
        Origin: ORIGIN,
        "X-App-Level": "wpseemol",
        "X-Api-Public-Key": expectedPublicKey("wpseemol") ?? "",
        Authorization: `Bearer ${sketchTokens.p1}`,
      },
      body: f,
    });
    assert.equal(r.status, 403);
  });

  test("save → list → open → rename → overwrite → delete; others can't touch it", async () => {
    const created = await sk("", { token: sketchTokens.p1, form: form({ name: "  My   poster  " }) });
    assert.equal(created.status, 201);
    const project = created.json.project as { id: string; name: string; width: number; height: number; thumbUrl: string };
    assert.equal(project.name, "My poster");
    assert.equal(project.width, 640);
    assert.equal(project.height, 480);
    assert.ok(project.thumbUrl.startsWith("http"));
    assert.equal("fileKey" in project, false);

    const list = await sk("", { token: sketchTokens.p1 });
    assert.deepEqual((list.json.projects as { id: string }[]).map((p) => p.id), [project.id]);

    const file = await sk(`/${project.id}/file`, { token: sketchTokens.p1 });
    assert.equal(file.status, 200);
    assert.match(file.type, /application\/gzip/);
    assert.equal(JSON.parse(gunzipSync(file.buf).toString("utf8")).width, 640);

    // Another user sees nothing and can't read, rename, overwrite or delete it.
    assert.equal(((await sk("", { token: sketchTokens.p2 })).json.projects as unknown[]).length, 0);
    assert.equal((await sk(`/${project.id}/file`, { token: sketchTokens.p2 })).status, 404);
    assert.equal((await sk(`/${project.id}`, { token: sketchTokens.p2, method: "PATCH", body: { name: "mine" } })).status, 404);
    assert.equal((await sk(`/${project.id}`, { token: sketchTokens.p2, method: "PUT", form: form({ name: "mine" }) })).status, 404);
    assert.equal((await sk(`/${project.id}`, { token: sketchTokens.p2, method: "DELETE" })).status, 404);

    const renamed = await sk(`/${project.id}`, { token: sketchTokens.p1, method: "PATCH", body: { name: "Renamed" } });
    assert.equal(renamed.status, 200);
    assert.equal((renamed.json.project as { name: string }).name, "Renamed");
    assert.equal((await sk(`/${project.id}`, { token: sketchTokens.p1, method: "PATCH", body: { name: "<b>x</b>" } })).status, 400);

    const before = await prisma.sketchProject.findUniqueOrThrow({ where: { id: project.id } });
    const saved = await sk(`/${project.id}`, {
      token: sketchTokens.p1,
      method: "PUT",
      form: form({ name: "Bigger", file: new Uint8Array(gzipSync(JSON.stringify(doc(1920, 1080)))) }),
    });
    assert.equal(saved.status, 200);
    assert.equal((saved.json.project as { width: number }).width, 1920);
    const after = await prisma.sketchProject.findUniqueOrThrow({ where: { id: project.id } });
    assert.notEqual(after.fileKey, before.fileKey);

    assert.equal((await sk(`/${project.id}`, { token: sketchTokens.p1, method: "DELETE" })).status, 200);
    assert.equal((await sk(`/${project.id}/file`, { token: sketchTokens.p1 })).status, 404);
  });
});

describe("locate saved places keep checkout copy and postcode", () => {
  const locateTokens: Record<string, string> = {};

  before(async () => {
    locateTokens.p1 = (await createLoginSession({ userId: P1.id, level: "locate" })).token;
    locateTokens.p2 = (await createLoginSession({ userId: P2.id, level: "locate" })).token;
  });

  const loc = (path: string, opts: Opts = {}) =>
    call(`/v1/locate/places${path}`, { ...opts, level: "locate" });

  test("save keeps checkout copy and postcode; public link shows them", async () => {
    const copy = [
      "Full address (EN): 12 Test Road, Khulna 9100, Bangladesh",
      "Street / road: Test Road",
      "Postal code: 9100",
      "Country: Bangladesh",
    ].join("\n");
    const created = await loc("", {
      token: locateTokens.p1,
      body: {
        name: "API test home",
        category: "home",
        landmark: "Blue gate",
        address: copy,
        postcode: "9100",
        lat: 22.8456,
        lng: 89.5403,
      },
    });
    assert.equal(created.status, 201);
    const place = created.json.place as {
      id: string;
      address: string;
      postcode: string;
      shareSlug: string | null;
    };
    assert.equal(place.postcode, "9100");
    assert.match(place.address, /Postal code: 9100/);
    assert.equal(place.shareSlug, null);

    const shared = await loc(`/${place.id}/share`, { token: locateTokens.p1, method: "POST" });
    assert.equal(shared.status, 200);
    const slug = (shared.json.place as { shareSlug: string }).shareSlug;
    assert.ok(slug);

    const pub = await loc(`/shared/${slug}`);
    assert.equal(pub.status, 200);
    const view = pub.json.place as { postcode: string; address: string };
    assert.equal(view.postcode, "9100");
    assert.match(view.address, /Test Road/);

    await prisma.savedPlace.deleteMany({ where: { id: place.id } });
  });

  test("401 without login, 403 from another app, 404 for unknown id", async () => {
    assert.equal((await loc("")).status, 401);
    assert.equal(
      (await call("/v1/locate/places", { token: tokens[P1.id], level: "tictactoe" })).status,
      403,
    );
    assert.equal(
      (await loc("/clxxxxxxxxxxxxxxxxxxxxxx", { token: locateTokens.p1, method: "PATCH", body: { name: "Nope" } })).status,
      404,
    );
    assert.equal((await loc("/shared/not-a-real-slug")).status, 404);
    assert.equal((await loc("/photo/clxxxxxxxxxxxxxxxxxxxxxx")).status, 404);
    assert.equal((await loc("/photo/bad.id")).status, 404);
  });

  test("public photo is readable without a place link only when photos are public", async () => {
    const created = await loc("", {
      token: locateTokens.p1,
      body: {
        name: "API test photo home",
        category: "home",
        lat: 22.8456,
        lng: 89.5403,
        photosPublic: false,
      },
    });
    assert.equal(created.status, 201);
    const place = created.json.place as { id: string; shareSlug: string | null };
    assert.equal(place.shareSlug, null);

    const photo = await prisma.savedPlacePhoto.create({
      data: {
        placeId: place.id,
        key: "place-images/apitest-photo.jpg",
        url: "http://localhost:9000/place-images/apitest-photo.jpg",
        width: 640,
        height: 480,
        bytes: 12000,
      },
    });

    assert.equal((await loc(`/photo/${photo.id}`)).status, 404);

    const madePublic = await loc(`/${place.id}`, {
      token: locateTokens.p1,
      method: "PATCH",
      body: { photosPublic: true },
    });
    assert.equal(madePublic.status, 200);

    const pub = await loc(`/photo/${photo.id}`);
    assert.equal(pub.status, 200);
    assert.equal((pub.json.photo as { id: string }).id, photo.id);
    assert.equal(
      (pub.json.photo as { url: string }).url,
      "http://localhost:9000/place-images/apitest-photo.jpg",
    );
    assert.equal("place" in (pub.json.photo as object), false);

    assert.equal(
      (await call(`/v1/locate/places/photo/${photo.id}`, { level: "tictactoe" })).status,
      403,
    );

    await prisma.savedPlace.deleteMany({ where: { id: place.id } });
  });

  test("hostile checkout copy is rejected with JSON errors", async () => {
    const cases = [
      { name: "<script>alert(1)</script>", lat: 22.8, lng: 89.5 },
      { name: "Home", address: "ok", postcode: "<b>9100</b>", lat: 22.8, lng: 89.5 },
      { name: "Home", address: "a".repeat(2001), lat: 22.8, lng: 89.5 },
      { name: "Home", lat: "22.8", lng: 89.5 },
    ];
    for (const body of cases) {
      const r = await loc("", { token: locateTokens.p1, body });
      assert.equal(r.status, 400, JSON.stringify(body).slice(0, 80));
      assert.equal(r.json.ok, false);
      assert.equal(typeof r.json.error, "string");
    }
  });
});

