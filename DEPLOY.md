# Deploy (manual Vercel)

Three Vercel projects, one shared auth API. Link them with matching env key/value pairs.

| Vercel project | Root Directory | Prod URL |
|----------------|----------------|----------|
| `wpseemol` | `wpseemol` | `https://www.wpseemol.site` |
| `locate` | `locate` | `https://locate.wpseemol.site` |
| `backend-api` | `backend-api` | `https://api.wpseemol.site` |

## Deploy commands

Log in once (`vercel login`), then from the repo:

```bash
cd wpseemol && vercel --prod
cd ../locate && vercel --prod
cd ../backend-api && vercel --prod
```

First time per folder: `vercel` will ask to link/create the project — set **Root Directory** to that folder name if linking from the monorepo root instead.

## Env key-value links (Production)

Set in each Vercel project → **Settings → Environment Variables** (Production). Never commit real secrets.

### backend-api

| Key | Example value |
|-----|----------------|
| `DATABASE_URL` | Prisma / Postgres connection string |
| `NODE_ENV` | `production` |
| `FRONTEND_URL` | `https://www.wpseemol.site` |
| `FRONTEND_WPSEEMOL_URL` | `https://www.wpseemol.site` |
| `FRONTEND_LOCATE_URL` | `https://locate.wpseemol.site` |
| `CORS_ORIGINS` | `https://www.wpseemol.site,https://wpseemol.site,https://locate.wpseemol.site` |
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

## Google Cloud console

Authorized redirect URI must match exactly:

`https://api.wpseemol.site/v1/auth/google/callback`

## API lock (production)

- **Public:** `GET /v1/health`, `GET /health`, `GET /v1/auth/google/callback`, `OPTIONS *`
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
