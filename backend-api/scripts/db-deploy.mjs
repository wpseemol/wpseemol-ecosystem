#!/usr/bin/env node
/**
 * Database step of every backend-api deploy (`build:vercel`, `db:deploy`).
 *
 *   1. `prisma migrate deploy` — apply every pending migration.
 *   2. If the database was created with `db push` and has no migration history
 *      (P3005), mark the migrations whose objects already exist as applied,
 *      then deploy the rest.
 *   3. `prisma/seed.mjs` — idempotent seed.
 *
 * Any failure exits non-zero so the build fails: new API code must never ship
 * against an older schema (that is how `User.disabledAt` broke login).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const schema = path.join(root, 'prisma', 'schema.prisma');
const migrationsDir = path.join(root, 'prisma', 'migrations');

function log(msg) {
  console.log(`[db-deploy] ${msg}`);
}

function fail(msg) {
  console.error(`\n[db-deploy] FAILED: ${msg}\n`);
  process.exit(1);
}

function prismaCli() {
  const local = path.join(root, 'node_modules', 'prisma', 'build', 'index.js');
  if (existsSync(local)) return local;
  const require = createRequire(import.meta.url);
  return path.join(path.dirname(require.resolve('prisma/package.json')), 'build', 'index.js');
}

const env = { ...process.env };

if (!env.API_DATABASE_URL) {
  if (env.VERCEL && env.VERCEL_ENV !== 'production') {
    log(`API_DATABASE_URL not set for ${env.VERCEL_ENV} build — skipping migrations.`);
    process.exit(0);
  }
  fail(
    'API_DATABASE_URL is not set. On Vercel, make sure it is available to the ' +
      'Production *build* (Settings → Environment Variables), not only at runtime.',
  );
}
// The schema's runtime `url` must resolve for the CLI too.
env.API_DATABASE_URL_POOLED ||= env.API_DATABASE_URL;

const cli = prismaCli();

function prisma(args) {
  const res = spawnSync(process.execPath, [cli, ...args, '--schema', schema], {
    cwd: root,
    env,
    encoding: 'utf8',
  });
  const output = `${res.stdout || ''}${res.stderr || ''}`;
  process.stdout.write(output);
  return { ok: res.status === 0, output };
}

function migrationNames() {
  return readdirSync(migrationsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
}

const table = (name) => `to_regclass('public."${name}"') IS NOT NULL`;
const column = (t, c) =>
  `EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = '${t}' AND column_name = '${c}')`;
const enumValue = (type, value) =>
  `EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid WHERE t.typname = '${type}' AND e.enumlabel = '${value}')`;

/**
 * What each migration creates — used only to adopt a `db push` database.
 * New migrations need no entry: after adoption they are tracked normally.
 */
const MARKERS = {
  '20260316120000_init': [table('User'), table('Session'), table('LoginEvent'), table('ContactInquiry')],
  '20261216180000_tictactoe': [
    table('Friendship'),
    table('PlayRequest'),
    table('GameInvite'),
    table('Game'),
    enumValue('AppLevel', 'tictactoe'),
  ],
  '20261217020000_admin_social': [
    column('User', 'disabledAt'),
    table('SocialPost'),
    table('SocialLike'),
    table('SocialComment'),
    enumValue('AppLevel', 'admin'),
    enumValue('AppLevel', 'social'),
  ],
  '20261224010000_site_visits': [table('SiteVisitDay'), table('SiteVisitor'), table('SiteVisitPath')],
  '20261224020000_site_visit_country': [table('SiteVisitCountry')],
  '20261224030000_friends_notifications_profile_privacy': [
    table('Notification'),
    table('FriendSuggestionDismissal'),
    column('User', 'birthDate'),
  ],
  '20261224040000_push_subscriptions': [table('PushSubscription')],
  '20261224050000_ttt_history_shares': [table('TttShare'), column('Game', 'finishedAt')],
  '20261224060000_friend_invite_links': [table('FriendInviteLink')],
  '20261224070000_ad_formats': [column('Ad', 'format')],
  '20261224080000_sudoku_championship': [
    enumValue('AppLevel', 'sudoku'),
    table('SudokuEasyPuzzle'),
    table('SudokuMediumPuzzle'),
    table('SudokuHardPuzzle'),
    table('SudokuGame'),
    table('SudokuChampionAward'),
  ],
  '20261224090000_sketch_projects': [table('SketchProject')],
};

async function adoptExistingDatabase() {
  const { PrismaClient } = await import('@prisma/client');
  const db = new PrismaClient({ datasourceUrl: env.API_DATABASE_URL });
  const applied = [];
  try {
    for (const name of migrationNames()) {
      const checks = MARKERS[name];
      if (!checks) break;
      const rows = await db.$queryRawUnsafe(
        `SELECT ${checks.map((c, i) => `(${c}) AS c${i}`).join(', ')}`,
      );
      const present = Object.values(rows[0]).filter(Boolean).length;
      if (present === 0) break;
      if (present < checks.length) {
        fail(
          `Migration ${name} is only partly present in the database ` +
            `(${present}/${checks.length} objects). Fix it by hand, then run ` +
            `\`prisma migrate resolve --applied ${name}\`.`,
        );
      }
      applied.push(name);
    }
  } finally {
    await db.$disconnect();
  }

  for (const name of applied) {
    log(`Adopting existing schema: marking ${name} as applied.`);
    if (!prisma(['migrate', 'resolve', '--applied', name]).ok) {
      fail(`Could not mark ${name} as applied.`);
    }
  }
}

log('Applying pending migrations…');
let res = prisma(['migrate', 'deploy']);

if (!res.ok && res.output.includes('P3005')) {
  log('Database has tables but no migration history — adopting it.');
  await adoptExistingDatabase();
  res = prisma(['migrate', 'deploy']);
}

if (!res.ok) {
  if (res.output.includes('P3009') || res.output.includes('P3018')) {
    fail(
      'A migration failed in this database. Fix the data/SQL, then run ' +
        '`prisma migrate resolve --rolled-back <migration>` (or `--applied` ' +
        'if you applied it by hand) and redeploy.',
    );
  }
  fail('prisma migrate deploy failed (see output above).');
}

log('Seeding…');
const seed = spawnSync(process.execPath, [path.join(root, 'prisma', 'seed.mjs')], {
  cwd: root,
  env,
  stdio: 'inherit',
});
if (seed.status !== 0) fail('Seed failed (see output above).');

log('Database is up to date.');
