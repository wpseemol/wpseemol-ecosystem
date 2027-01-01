# Deploy (manual Vercel)

Four Vercel projects, one shared auth API. Link them with matching env key/value pairs.

| Vercel project | Root Directory | Prod URL |
|----------------|----------------|----------|
| `wpseemol` | `wpseemol` | `https://www.wpseemol.com` |
| `locate` | `locate` | `https://locate.wpseemol.com` |
| `tic-tac-toe` | `tic-tac-toe` | `https://tictactoe.wpseemol.com` |
| `wpsketch` | `wpsketch` | `https://sketch.wpseemol.com` |
| `backend-api` | `backend-api` | `https://api.wpseemol.com` |

## Deploy order (always)

1. **Deploy `backend-api` first** — its build migrates + seeds the production DB
2. Deploy `wpseemol` + `locate` + `tic-tac-toe`

Never deploy frontends before the API when you changed auth or DB fields.

## Production database (automatic on every API deploy)

`backend-api`'s Vercel build (`build:vercel`) runs `scripts/db-deploy.mjs` before compiling:

1. `prisma migrate deploy` — applies every pending migration in `backend-api/prisma/migrations/`.
2. If the DB was created with `db push` and has no migration history (P3005), it marks the migrations whose tables/columns already exist as applied, then deploys the rest.
3. `prisma/seed.mjs` — idempotent seed. Every env: users in `ADMIN_EMAILS` → `admin`. Development only: demo rows in every table (never in production).

If any step fails, **the build fails** — new API code never ships against an old schema.
`API_DATABASE_URL` (direct) must be available to the Production **build** in Vercel env settings.

### Every release that changes `schema.prisma`

```bash
cd backend-api
pnpm run db:migrate          # creates prisma/migrations/<timestamp>_<name> on the dev DB
git add prisma/migrations && git commit   # the migration MUST be committed
```

Never use `db:push` for a schema change you will ship — it changes the dev DB without writing a migration, so production never gets it.

### Scripts

| Script | Env file | Purpose |
|--------|----------|---------|
| `pnpm run db:migrate` | `.env.dev` | Create + apply migration on local DB |
| `pnpm run db:deploy:dev` | `.env.dev` | Migrate + seed local DB (same steps as prod build) |
| `pnpm run db:seed` | `.env.dev` | Seed local DB only |
| `pnpm run db:deploy` | `.env.pro` | Migrate + seed prod by hand (needs prod `API_DATABASE_URL` in `.env.pro`) |
| `pnpm run db:migrate:status` | `.env.pro` | Show prod migration status |
| `pnpm run db:push` | `.env.dev` | Throwaway experiments only (do not use on prod) |

## Deploy commands

Log in once (`vercel login`), then from the repo root:

```bash
bash deploy.sh        # ↑/↓ move · space toggle · a = all · enter, then confirm
                      # uploads each selected .env.pro to Vercel Production, then deploys
bash deploy.sh env    # same picker, uploads each selected .env.pro only
bash deploy.sh all    # every shipping project: env upload + deploy, API first, after confirm
```

Or deploy one project at a time — **API first**:

```bash
# 1) API first — build migrates + seeds the DB (from backend-api folder)
cd backend-api && vercel --prod
# If build fails with exit 127: prisma/tsc were missing — fixed via npm run build:vercel


# 2) Frontends
cd ../wpseemol && vercel --prod
cd ../locate && vercel --prod
cd ../tic-tac-toe && vercel --prod
```

First time per folder: `vercel` will ask to link/create the project — set **Root Directory** to that folder name if linking from the monorepo root instead.

## Env key-value links (Production)

Set in each Vercel project → **Settings → Environment Variables** (Production). Never commit real secrets.

### backend-api

| Key | Example value |
|-----|----------------|
| `API_DATABASE_URL_POOLED` | Already from Prisma Postgres (pooled) — used by the app |
| `API_DATABASE_URL` | Already from Prisma Postgres (direct) — used by `migrate deploy` |
| ~~`DATABASE_URL`~~ | Not required anymore (schema reads `API_*` names). Ignore “Needs Attention” or delete it. |
| `NODE_ENV` | `production` |
| `FRONTEND_URL` | `https://www.wpseemol.com` |
| `FRONTEND_WPSEEMOL_URL` | `https://www.wpseemol.com` |
| `FRONTEND_LOCATE_URL` | `https://locate.wpseemol.com` |
| `FRONTEND_TICTACTOE_URL` | `https://tictactoe.wpseemol.com` |
| `CORS_ORIGINS` | `https://www.wpseemol.com,https://wpseemol.com,https://locate.wpseemol.com,https://tictactoe.wpseemol.com` |
| `RESEND_API_KEY` | *(optional)* email invites for tic-tac-toe |
| `INVITE_FROM_EMAIL` | *(optional)* verified Resend from-address |
| `API_LOCK_ORIGINS` | *(optional)* same as `CORS_ORIGINS` if set; otherwise CORS list is used |
| `GOOGLE_CLIENT_ID` | Google OAuth client id |
| `GOOGLE_CLIENT_SECRET` | Google OAuth secret |
| `GOOGLE_REDIRECT_URI` | `https://api.wpseemol.com/v1/auth/google/callback` |
| `AUTH_SECRET` | long random string |
| `ADMIN_EMAILS` | comma-separated admin emails |
| `STORAGE_DRIVER` | `s3` |
| `S3_ENDPOINT` | R2 endpoint |
| `S3_REGION` | `auto` |
| `S3_ACCESS_KEY_ID` | R2 access key |
| `S3_SECRET_ACCESS_KEY` | R2 secret |
| `S3_BUCKET` | `wpseemol-uploads` |
| `S3_PUBLIC_URL` | public media host |
| `S3_FORCE_PATH_STYLE` | `false` |

Templates: `backend-api/.env.pro.example`

### wpseemol

| Key | Example value |
|-----|----------------|
| `NEXT_PUBLIC_SITE_URL` | `https://www.wpseemol.com` |
| `NEXT_PUBLIC_API_URL` | `https://api.wpseemol.com` |
| `NEXT_PUBLIC_LOCATE_URL` | `https://locate.wpseemol.com` |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | *(optional)* |

Templates: `wpseemol/.env.pro.example`

### locate

| Key | Example value |
|-----|----------------|
| `NEXT_PUBLIC_SITE_URL` | `https://locate.wpseemol.com` |
| `NEXT_PUBLIC_API_URL` | `https://api.wpseemol.com` |
| `NEXT_PUBLIC_WPSEEMOL_URL` | `https://www.wpseemol.com` |

Templates: `locate/.env.pro.example`

### tic-tac-toe

| Key | Example value |
|-----|----------------|
| `NEXT_PUBLIC_SITE_URL` | `https://tictactoe.wpseemol.com` |
| `NEXT_PUBLIC_API_URL` | `https://api.wpseemol.com` |
| `NEXT_PUBLIC_WPSEEMOL_URL` | `https://www.wpseemol.com` |

Templates: `tic-tac-toe/.env.pro.example`

## Google Cloud console

Authorized redirect URI must match exactly:

`https://api.wpseemol.com/v1/auth/google/callback`

## API lock (production)

- **Public:** `GET /`, `GET /v1/health`, `GET /health`, `GET /v1/auth/google/callback`, `GET /v1/tictactoe/invites/:token`, `OPTIONS *`
- **Site-only:** all other routes — browser `Origin` / `Referer` must match `CORS_ORIGINS` (or `API_LOCK_ORIGINS`)
- Dev (`NODE_ENV=development`) skips the lock so local `curl` still works

## Smoke checks after deploy

```bash
curl -sS https://api.wpseemol.com/v1/health
# → {"ok":true,...}

curl -sS -o /dev/null -w '%{http_code}\n' https://api.wpseemol.com/v1/auth/me
# → 403 (no site Origin)

curl -sS -o /dev/null -w '%{http_code}\n' \
  -H 'Origin: https://www.wpseemol.com' \
  https://api.wpseemol.com/v1/auth/me
# → 401 (allowed origin, but no session)
```

Then in the browser: login on www and locate, open `/account`, confirm profile still works.
