# Deploy (manual Vercel)

Four Vercel projects, one shared auth API. Link them with matching env key/value pairs.

| Vercel project | Root Directory | Prod URL |
|----------------|----------------|----------|
| `wpseemol` | `wpseemol` | `https://www.wpseemol.site` |
| `locate` | `locate` | `https://locate.wpseemol.site` |
| `tic-tac-toe` | `tic-tac-toe` | `https://tictactoe.wpseemol.site` |
| `online-photoshop` | `online-photoshop` | `https://photoshop.wpseemol.site` |
| `backend-api` | `backend-api` | `https://api.wpseemol.site` |

## Deploy order (always)

1. **Migrate production database** (schema before new API code)
2. **Deploy `backend-api` first**
3. Deploy `wpseemol` + `locate` + `tic-tac-toe`

Never deploy frontends before the API when you changed auth or DB fields.

## Production database migration

Prisma migrations live in `backend-api/prisma/migrations/`.  
Prod uses `DATABASE_URL` from `backend-api/.env.pro` (same URL as Vercel env).

### Every release that changes `schema.prisma`

```bash
# 1) Create a migration locally (dev DB) when you change the schema
cd backend-api
pnpm run db:migrate
# → prompts for a name, writes prisma/migrations/...

# 2) Apply pending migrations to PRODUCTION (before vercel --prod)
pnpm run db:migrate:deploy
# uses .env.pro → DATABASE_URL

# Optional check
pnpm run db:migrate:status
```

### First time on a brand-new empty prod DB

```bash
cd backend-api
# Ensure .env.pro has the real production DATABASE_URL
pnpm run db:migrate:deploy
```

### First time if prod already has tables (from old `db push`)

Do **not** re-run the init SQL. Mark the baseline as already applied, then only new migrations will run:

```bash
cd backend-api
pnpm exec prisma migrate resolve --applied 20260316120000_init --schema prisma/schema.prisma
# run with prod URL:
node --env-file=.env.pro ./node_modules/prisma/build/index.js migrate resolve --applied 20260316120000_init
```

After that, use `pnpm run db:migrate:deploy` for future changes.

### Scripts

| Script | Env file | Purpose |
|--------|----------|---------|
| `pnpm run db:migrate` | `.env.dev` | Create + apply migration on local DB |
| `pnpm run db:migrate:deploy` | `.env.pro` | Apply pending migrations to prod |
| `pnpm run db:migrate:status` | `.env.pro` | Show prod migration status |
| `pnpm run db:push` | `.env.dev` | Dev-only shortcut (do not use on prod) |

## Deploy commands

Log in once (`vercel login`), then from the repo — **API first**:

```bash
# 0) DB schema (if schema changed)
cd backend-api && pnpm run db:migrate:deploy

# 1) API first (from backend-api folder)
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
| `FRONTEND_URL` | `https://www.wpseemol.site` |
| `FRONTEND_WPSEEMOL_URL` | `https://www.wpseemol.site` |
| `FRONTEND_LOCATE_URL` | `https://locate.wpseemol.site` |
| `FRONTEND_TICTACTOE_URL` | `https://tictactoe.wpseemol.site` |
| `CORS_ORIGINS` | `https://www.wpseemol.site,https://wpseemol.site,https://locate.wpseemol.site,https://tictactoe.wpseemol.site` |
| `RESEND_API_KEY` | *(optional)* email invites for tic-tac-toe |
| `INVITE_FROM_EMAIL` | *(optional)* verified Resend from-address |
| `API_LOCK_ORIGINS` | *(optional)* same as `CORS_ORIGINS` if set; otherwise CORS list is used |
| `GOOGLE_CLIENT_ID` | Google OAuth client id |
| `GOOGLE_CLIENT_SECRET` | Google OAuth secret |
| `GOOGLE_REDIRECT_URI` | `https://api.wpseemol.site/v1/auth/google/callback` |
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
| `NEXT_PUBLIC_SITE_URL` | `https://www.wpseemol.site` |
| `NEXT_PUBLIC_API_URL` | `https://api.wpseemol.site` |
| `NEXT_PUBLIC_LOCATE_URL` | `https://locate.wpseemol.site` |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | *(optional)* |

Templates: `wpseemol/.env.pro.example`

### locate

| Key | Example value |
|-----|----------------|
| `NEXT_PUBLIC_SITE_URL` | `https://locate.wpseemol.site` |
| `NEXT_PUBLIC_API_URL` | `https://api.wpseemol.site` |
| `NEXT_PUBLIC_WPSEEMOL_URL` | `https://www.wpseemol.site` |

Templates: `locate/.env.pro.example`

### tic-tac-toe

| Key | Example value |
|-----|----------------|
| `NEXT_PUBLIC_SITE_URL` | `https://tictactoe.wpseemol.site` |
| `NEXT_PUBLIC_API_URL` | `https://api.wpseemol.site` |
| `NEXT_PUBLIC_WPSEEMOL_URL` | `https://www.wpseemol.site` |

Templates: `tic-tac-toe/.env.pro.example`

## Google Cloud console

Authorized redirect URI must match exactly:

`https://api.wpseemol.site/v1/auth/google/callback`

## API lock (production)

- **Public:** `GET /`, `GET /v1/health`, `GET /health`, `GET /v1/auth/google/callback`, `GET /v1/tictactoe/invites/:token`, `OPTIONS *`
- **Site-only:** all other routes — browser `Origin` / `Referer` must match `CORS_ORIGINS` (or `API_LOCK_ORIGINS`)
- Dev (`NODE_ENV=development`) skips the lock so local `curl` still works

## Smoke checks after deploy

```bash
curl -sS https://api.wpseemol.site/v1/health
# → {"ok":true,...}

curl -sS -o /dev/null -w '%{http_code}\n' https://api.wpseemol.site/v1/auth/me
# → 403 (no site Origin)

curl -sS -o /dev/null -w '%{http_code}\n' \
  -H 'Origin: https://www.wpseemol.site' \
  https://api.wpseemol.site/v1/auth/me
# → 401 (allowed origin, but no session)
```

Then in the browser: login on www and locate, open `/account`, confirm profile still works.
