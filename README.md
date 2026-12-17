# Sentosa Kanvas — Tobacco Sales & Warehouse Management

Inventory and sales-accountability system for a tobacco distributor operating two regions: **KALTARA** and **WAHAU**.

- Frontend: React 19 + Vite + Tailwind (`src/`)
- Backend: NestJS 11 + SQLite (`node:sqlite`) + Redis sessions (`backend/`)

## Prerequisites

- Node.js **22.5+** (uses built-in `node:sqlite`; tested on 24.x)
- Redis (optional in single-instance dev — falls back to in-memory sessions when unreachable; use `docker compose up -d redis` or set `REDIS_URL` in production)

## Setup

### 1. Redis (optional locally)

```bash
docker compose up -d redis
```

If Redis is unreachable, the API logs a warning and keeps sessions in memory (`REDIS_FALLBACK_MEMORY=true`). Sessions reset on restart and do not work across multiple instances — set `REDIS_URL` for production.

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env   # then edit JWT_SECRET
npm run start:dev
```

On first boot the server creates the SQLite database at `DATABASE_PATH` (default `./data/sentosa-kanvas.sqlite`), seeds default products, and creates an admin account:

- identifier: `SEED_ADMIN_IDENTIFIER` or `admin@sentosakanvas.id`
- password: `SEED_ADMIN_PASSWORD` or a random password printed once in the server log as `[seed] Admin created: ...`

Change the admin password from the sidebar key icon after signing in. Sales accounts are created by the admin from **Kelola Akun Sales**.

### 3. Frontend

```bash
npm install
npm run dev
```

Vite proxies `/api` to `http://localhost:3000`.

For a deployed API, set `VITE_API_BASE_URL` (e.g. `https://your-backend.onrender.com`) in `.env` or Vercel build env vars before building. All frontend fetches go through `src/services/apiBase.js` (`apiUrl(path)` → `${VITE_API_BASE_URL}/api...`).

### Production / Vercel notes

- Frontend on Vercel: set `VITE_API_BASE_URL`; backend needs its own origin (`CORS_ORIGIN` on backend must include the Vercel URL).
- Backend on a persistent host (Render/Railway/Fly) with a persistent disk for SQLite (`DATABASE_PATH=/data/sentosa-kanvas.sqlite`). Vercel serverless cannot persist SQLite files.
- Hosted Redis: set `REDIS_URL=rediss://:password@host:port` (or `redis://...`). `REDIS_FALLBACK_MEMORY` should stay `true` only for single-instance setups.

## Scripts

| Location | Command | Purpose |
|---|---|---|
| root | `npm run dev` | Vite dev server |
| root | `npm run build` | Production build |
| root | `npm test` | Frontend unit tests (Vitest) |
| backend | `npm run start:dev` | NestJS watch mode |
| backend | `npm run build` | Compile backend |
| backend | `npx vitest run` | Backend unit tests |
| backend | `npx tsc --noEmit` | Type check |

## Key rules

- All ledger data is persisted in SQLite via `/api/ledger/*`. The browser only stores the auth token.
- Admin routes: `/admin/laporan-stok`, `/admin/kelola-sales`, `/admin/kelola-harga`.
- Sales route: `/sales/catat-penjualan`.
- Roles enforced server-side (`JwtAuthGuard` + `RolesGuard`); sales users only see their own stock, reports and payments.
- Prices are per **bungkus (pack)** per region; pickup items snapshot the unit price, and returns/closings use pickup-time value.
- Warehouse stock = stock-in − active pickups + good returns. Damaged returns are tracked separately.
- Documents can be voided (never deleted); voided rows are excluded from all calculations.
- Products and sales are archived rather than deleted when referenced by history.

## Backup

- Admin UI: Settings tab → download JSON snapshot.
- Server disaster recovery: copy `backend/data/sentosa-kanvas.sqlite` (stop server or use SQLite backup).
