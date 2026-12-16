# backend-api

**Express + Prisma + PostgreSQL** API for the wpseemol portfolio.

## Stack

| Piece | Tech |
|-------|------|
| HTTP | Express |
| ORM | Prisma |
| Dev DB | Docker Postgres (`docker-compose.yml` at repo root) |
| Prod DB | Vercel Prisma Postgres Free |

## Dev setup (all-in-one)

From **repo root**:

```bash
npm install
npm run setup:dev          # docker postgres + Adminer + prisma generate + db push
npm run dev:api            # http://localhost:4000
npm run dev:wpseemol       # http://localhost:3000
# Table GUI (phpMyAdmin-style): http://localhost:8080
```

Or step by step:

```bash
npm run db:up              # Postgres on :5432
cp backend-api/.env.example backend-api/.env
npm run db:generate
npm run db:push
npm run dev:api
```

### Production migrations

Do **not** use `db push` on prod. Use migrations (see root [`DEPLOY.md`](../DEPLOY.md)):

```bash
# After schema change — create migration on local DB
pnpm run db:migrate

# Before vercel --prod for the API — apply to prod (.env.pro)
pnpm run db:migrate:deploy
```

Deploy order: **migrate → API → frontends**.

Local `DATABASE_URL`:

```env
postgresql://wpseemol:wpseemol_dev@localhost:5432/wpseemol_dev?schema=public
```

### Adminer (table GUI)

http://localhost:8080 — like phpMyAdmin for Postgres.

| Field | Value |
|-------|-------|
| System | PostgreSQL |
| Server | `db` |
| Username | `wpseemol` |
| Password | `wpseemol_dev` |
| Database | `wpseemol_dev` |

Also: `npm run db:studio` (Prisma Studio) or `npm run db:ui` (Adminer only).

Frontend `.env`:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
```

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/` | Service info |
| `GET` | `/v1/health` | DB health (v1) |
| `GET` | `/health` | DB health (legacy alias) |
| `GET` | `/v1/auth/google?level=wpseemol` | Start Google OAuth (wpseemol) |
| `GET` | `/v1/auth/google/callback` | Google redirect → session + frontend callback |
| `POST` | `/v1/auth/register` | Password register (e.g. locate) |
| `POST` | `/v1/auth/login` | Password login (locate) |
| `GET` | `/v1/auth/me` | Current user (Bearer token) |
| `PATCH` | `/v1/auth/profile` | Set `username` / custom `imageUrl` |
| `GET` | `/v1/auth/logins` | Login history (`?level=locate` optional) |
| `POST` | `/v1/auth/logout` | Revoke current session |
| `POST` | `/api/contact` | Save contact enquiry |

### User roles

`User.role` enum (DB-validated): **`user`** (default) | **`admin`**.

Add more roles later in `prisma/schema.prisma` (`UserRole`) and `src/lib/roles.ts`.
Promote admins via `ADMIN_EMAILS=you@gmail.com` in `.env.dev` / `.env.pro`.
Protect routes with `requireAuth` + `requireRole("admin")`.

### Env files

| File | Use |
|------|-----|
| `.env.dev` | Local development |
| `.env.pro` | Production |
| `.env.dev.example` / `.env.pro.example` | Templates |

```bash
cp .env.dev.example .env.dev
cp .env.pro.example .env.pro
```

### Google login (wpseemol)

Add to `backend-api/.env.dev` (and `.env.pro` for prod):

```env
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=http://localhost:4000/v1/auth/google/callback
AUTH_SECRET=long-random-string
FRONTEND_WPSEEMOL_URL=http://localhost:3000
FRONTEND_LOCATE_URL=http://localhost:3001
```

Prod (`.env.pro`): redirect `https://api.wpseemol.site/v1/auth/google/callback`,
frontends `https://www.wpseemol.site` + `https://locate.wpseemol.site`.

In [Google Cloud Console](https://console.cloud.google.com/apis/credentials) create an OAuth client
(Web application) and set the Authorized redirect URI to the same
`GOOGLE_REDIRECT_URI`.

Flow: open `/login` on wpseemol → Google → Gmail name + photo saved → optional
username / custom image on `/account`.

```bash
# Browser: http://localhost:4000/v1/auth/google?level=wpseemol

# After login
curl -s http://localhost:4000/v1/auth/me -H "Authorization: Bearer <token>"

curl -s -X PATCH http://localhost:4000/v1/auth/profile \
  -H "Authorization: Bearer <token>" \
  -H 'Content-Type: application/json' \
  -d '{"username":"seemol","imageUrl":null}'
```

## Production

1. Vercel project → Root Directory = `backend-api`
2. Env: `DATABASE_URL` from Prisma Postgres Free integration
3. Env from `.env.pro`: CORS includes `www` / apex / `locate.wpseemol.site`; redirect `https://api.wpseemol.site/v1/auth/google/callback`
4. Frontend: `NEXT_PUBLIC_API_URL=<your-api-url>`
