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
| `GET` | `/health` | DB health |
| `POST` | `/api/contact` | Save contact enquiry |

## Production

1. Vercel project → Root Directory = `backend-api`
2. Env: `DATABASE_URL` from Prisma Postgres Free integration
3. Env: `CORS_ORIGINS=https://www.wpseemol.site,https://wpseemol.site`
4. Frontend: `NEXT_PUBLIC_API_URL=<your-api-url>`
