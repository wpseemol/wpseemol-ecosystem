# backend-api

Prisma + Hono API for the wpseemol portfolio (contact enquiries).

## Stack

- **Hono** — HTTP API
- **Prisma** — ORM + migrations
- **PostgreSQL** — Prisma Postgres free (~2GB) or Vercel/Neon Postgres

## Setup

1. Copy env:

```bash
cp .env.example .env
```

2. Create a Postgres database (pick one):

- [Prisma Postgres](https://www.prisma.io/postgres) (free tier)
- Vercel → Storage → Postgres
- [Neon](https://neon.tech)

Paste the connection string into `DATABASE_URL`.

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
