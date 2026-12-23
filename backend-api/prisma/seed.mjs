#!/usr/bin/env node
/**
 * Idempotent seed — runs on every deploy (scripts/db-deploy.mjs) and via `db:seed`.
 *
 * Every environment: role=admin mirrors ADMIN_EMAILS (promote + demote), and the
 * starter ad inventory (seed-ads.mjs) is inserted while the Ad table is empty.
 * Development only (APP_ENV=development, SEED_DEMO != 0): a small demo dataset
 * covering every table, with fixed ids so re-running never duplicates rows.
 * Production never gets demo rows — they would show up in feeds and the admin panel.
 */
import { PrismaClient } from '@prisma/client';
import { seedAds } from './seed-ads.mjs';

const db = new PrismaClient({
  datasourceUrl: process.env.API_DATABASE_URL || process.env.API_DATABASE_URL_POOLED,
});

function log(msg) {
  console.log(`[seed] ${msg}`);
}

async function syncAdmins() {
  const emails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (!emails.length) {
    log('ADMIN_EMAILS empty — no admin roles to sync.');
    return;
  }
  const { count } = await db.user.updateMany({
    where: { email: { in: emails, mode: 'insensitive' }, role: { not: 'admin' } },
    data: { role: 'admin' },
  });
  // ADMIN_EMAILS is the only source of admin access; the role column mirrors it.
  const demoted = await db.user.updateMany({
    where: { role: 'admin', NOT: { email: { in: emails, mode: 'insensitive' } } },
    data: { role: 'user' },
  });
  log(`Admin roles: ${count} promoted, ${demoted.count} demoted (${emails.length} listed).`);
}

async function seedDemo() {
  const users = [
    { id: 'seed_user_ava', email: 'ava@demo.wpseemol.test', firstName: 'Ava', lastName: 'Demo', username: 'ava_demo' },
    { id: 'seed_user_ben', email: 'ben@demo.wpseemol.test', firstName: 'Ben', lastName: 'Demo', username: 'ben_demo' },
    { id: 'seed_user_cy', email: 'cy@demo.wpseemol.test', firstName: 'Cy', lastName: 'Demo', username: 'cy_demo' },
  ];
  for (const u of users) {
    await db.user.upsert({
      where: { id: u.id },
      update: {},
      create: { ...u, name: `${u.firstName} ${u.lastName}` },
    });
  }
  const [ava, ben, cy] = users;

  // Already expired + revoked: exercises the table without creating a usable login.
  await db.session.upsert({
    where: { token: 'seed-demo-session-ava' },
    update: {},
    create: {
      id: 'seed_session_ava',
      token: 'seed-demo-session-ava',
      userId: ava.id,
      level: 'wpseemol',
      expiresAt: new Date('2020-01-01T00:00:00Z'),
      revokedAt: new Date('2020-01-01T00:00:00Z'),
    },
  });

  await db.loginEvent.upsert({
    where: { id: 'seed_login_ava' },
    update: {},
    create: { id: 'seed_login_ava', userId: ava.id, level: 'tictactoe', ip: '127.0.0.1', userAgent: 'seed' },
  });

  await db.contactInquiry.upsert({
    where: { id: 'seed_inquiry_1' },
    update: {},
    create: {
      id: 'seed_inquiry_1',
      name: 'Demo Client',
      email: 'client@demo.wpseemol.test',
      subject: 'API Starter package',
      projectType: 'API',
      budget: '$899',
      message: 'Seeded enquiry for local development.',
    },
  });

  await db.friendship.upsert({
    where: { fromUserId_toUserId: { fromUserId: ava.id, toUserId: ben.id } },
    update: {},
    create: { id: 'seed_friend_ava_ben', fromUserId: ava.id, toUserId: ben.id, status: 'accepted' },
  });
  await db.friendship.upsert({
    where: { fromUserId_toUserId: { fromUserId: cy.id, toUserId: ava.id } },
    update: {},
    create: { id: 'seed_friend_cy_ava', fromUserId: cy.id, toUserId: ava.id, status: 'pending' },
  });

  await db.game.upsert({
    where: { id: 'seed_game_ai' },
    update: {},
    create: {
      id: 'seed_game_ai',
      mode: 'ai',
      status: 'finished',
      board: 'X,O,X,,X,O,,,X',
      turn: 'O',
      playerXId: ava.id,
      aiPlaysAs: 'O',
      aiDifficulty: 'medium',
      winner: 'X',
      moveHistory: '[0,1,2,5,4,8]',
    },
  });
  await db.game.upsert({
    where: { id: 'seed_game_pvp' },
    update: {},
    create: { id: 'seed_game_pvp', mode: 'pvp', status: 'active', playerXId: ava.id, playerOId: ben.id },
  });

  await db.playRequest.upsert({
    where: { id: 'seed_play_ben_ava' },
    update: {},
    create: { id: 'seed_play_ben_ava', fromUserId: ben.id, toUserId: ava.id, status: 'accepted', gameId: 'seed_game_pvp' },
  });

  await db.gameInvite.upsert({
    where: { token: 'seed-demo-invite' },
    update: {},
    create: {
      id: 'seed_invite_1',
      email: 'friend@demo.wpseemol.test',
      token: 'seed-demo-invite',
      fromUserId: ava.id,
      expiresAt: new Date('2099-01-01T00:00:00Z'),
    },
  });

  await db.socialPost.upsert({
    where: { id: 'seed_post_1' },
    update: {},
    create: { id: 'seed_post_1', authorId: ava.id, title: 'Hello wpseemol', body: 'First seeded post on Social.' },
  });
  await db.socialLike.upsert({
    where: { postId_userId: { postId: 'seed_post_1', userId: ben.id } },
    update: {},
    create: { id: 'seed_like_1', postId: 'seed_post_1', userId: ben.id },
  });
  await db.socialComment.upsert({
    where: { id: 'seed_comment_1' },
    update: {},
    create: { id: 'seed_comment_1', postId: 'seed_post_1', authorId: cy.id, body: 'Nice one!' },
  });

  log('Demo data present in every table (development only).');
}

try {
  await syncAdmins();
  await seedAds(db, log);
  const isDev = process.env.APP_ENV === 'development' && process.env.VERCEL_ENV !== 'production';
  if (isDev && process.env.SEED_DEMO !== '0') await seedDemo();
} catch (err) {
  console.error('[seed] failed:', err);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
