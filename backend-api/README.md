# backend-api

Prisma + Hono API for the wpseemol portfolio (contact enquiries).

## Stack

- **Hono** — HTTP API
- **Prisma** — ORM + migrations
- **PostgreSQL** — Prisma Postgres free (~2GB) or Vercel/Neon Postgres

## Database strategy

| Env | Database |
|-----|----------|
| **Dev** | Docker Compose Postgres (`docker-compose.yml` at repo root) |
| **Prod** | Vercel Prisma Postgres Free (`prisma-postgres-coral-notebook`) |

## Setup (local / dev)

1. Start Postgres only:

```bash
# from repo root
npm run db:up
# or: docker compose up -d
```

2. Copy env and keep the local URL:

```bash
cp .env.example .env
# DATABASE_URL=postgresql://wpseemol:wpseemol_dev@localhost:5432/wpseemol_dev?schema=public
```

3. Install & push schema (from repo root):

```bash
npm install
npm run db:generate
npm run db:push
```

4. Run API:

```bash
npm run dev:api
# → http://localhost:4000
```

## Production (Vercel Prisma Postgres)

1. Vercel → Integrations → **Prisma Postgres** → your free DB  
2. Copy **DATABASE_URL** into the **backend-api** Vercel project env  
3. Set `CORS_ORIGINS` to your live site (`https://www.wpseemol.site`)  
4. Deploy `backend-api` — do **not** use Docker in production

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | DB health check |
| `POST` | `/api/contact` | Save contact enquiry |

### Contact body

```json
{
  "name": "Jane Doe",
  "email": "jane@company.com",
  "subject": "Next.js rebuild",
  "message": "Project details… (min 20 chars)",
  "projectType": "nextjs-frontend",
  "budget": "$1k–$5k"
}
```

## Connect frontend

In `frontend/.env`:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
```

Production:

```env
NEXT_PUBLIC_API_URL=https://api.your-domain.com
```

## Deploy on Vercel

1. New Vercel project → Root Directory = `backend-api`
2. Set `DATABASE_URL` + `CORS_ORIGINS`
3. Build runs `prisma generate`
4. Point frontend `NEXT_PUBLIC_API_URL` at the API deployment URL
