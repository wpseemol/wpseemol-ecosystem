# Sudoku

Full-stack Sudoku for the wpseemol ecosystem — monthly winners, first-solver pattern credit, 3-mistake destruction, and Easy → Medium → Hard escalation.

- **Stack:** Next.js App Router, TypeScript, Tailwind v4, Prisma + SQLite
- **Theme:** [`THEME.md`](./THEME.md) / wpseemol Signal Blue
- **Port:** `3006`

## Setup

```bash
cd sudoku
# DATABASE_URL is in .env (file:./prisma/dev.db)
pnpm db:push        # or: prisma db push
pnpm db:generate
pnpm dev
```

From monorepo root: `pnpm dev:sudoku`

## Rules (server-authoritative)

- **3 mistakes** → session `DESTROYED`
- **Solve** → claim first-solver if unclaimed → auto-start next harder puzzle
- **Monthly rotation** features Easy/Medium/Hard by day-of-month thirds
- Guests auto-provisioned via `sudoku_player_id` cookie
