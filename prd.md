# PRD — Sentosa Kanvas: Tobacco Sales & Warehouse Management System

Status: Draft v1.0
Date: 2026-12-17
Owner: Product / Engineering
Repository: `tobacco_sales_management_system`

---

## 1. Overview

Sentosa Kanvas is an internal inventory and sales-accountability system for a tobacco distributor operating two independent warehouses/regions: **KALTARA** and **WAHAU**.

The system tracks:
- Warehouse stock (in `pak`/packs, displayed in `dus`, `bal`, `slop`, `bungkus`).
- Pickup notes (`nota pengambilan`) issued to field sales.
- Sales returns (good stock returns to warehouse; damaged stock tracked separately).
- Cash deposits and receivable installments (`setoran cash`, `cicilan piutang`).
- Monthly sales closing (`tutup buku`) reconciling theoretical vs physical stock.
- Reports and backup/restore.

Current implementation is two loosely coupled applications:
- **Frontend**: React 19 + Vite + Tailwind, role-based routes (`admin`, `sales`).
- **Backend**: NestJS 11 + Redis, providing JWT authentication and session cache only.

**All business/transaction data currently lives in browser `localStorage`.** The backend stores no ledger data.

---

## 2. Problem Statement

The UI and domain model for the warehouse ledger are substantial, but the product is not yet operable as a real system:

1. Master data exists in two disconnected stores; admin price/sales pages write to a store the warehouse ledger never reads.
2. The sales mobile page is a static demo that ignores the logged-in sales user, their region, their assigned stock, and warehouse prices.
3. The backend only authenticates; there is no API or database for products, sales users, stock, pickups, returns, payments, or closings.
4. Money and stock are computed inconsistently across screens, using current prices instead of transaction-time prices, and with only partial transaction validation.
5. Attachments and backups can silently fail against the `localStorage` quota.
6. Security and operational hygiene (RoleGuard usage, default credentials, secrets in repo, Redis failure handling, no tests) are insufficient for production.

---

## 3. Goals & Success Criteria

### Goals
- One authoritative ledger with consistent stock, valuation, and receivable calculations.
- Admin can run the full monthly cycle: stock-in → pickup → returns → payments → closing → report.
- Each sales user can log in on mobile and record only data scoped to their own assigned stock and region.
- Data survives device loss via server persistence and/or reliable backup.
- Role and region boundaries are enforced server-side.

### Success Criteria
- A newly registered sales user can log in and see their actual assigned stock from pickup notes.
- Admin master data edits (products, per-region prices, sales users) immediately drive ledger pricing and account creation.
- For every sales user and month: `stock taken - good/bad returns - sold = physical stock` and the variance is persisted and reportable.
- Receivable statement ties out: pickup value − return value − payments = outstanding balance, using pickup-time prices.
- No transaction can produce negative warehouse stock or negative sales-held stock.
- Production build has no seeded credentials, no committed secrets, and passes unit + e2e tests in CI.

---

## 4. Personas & Roles

| Role | Surface | Responsibilities |
|---|---|---|
| Admin Gudang | Desktop (`/admin/*`) | Manage products/regional prices, sales master data, create sales accounts, stock-in, pickup notes, returns, payments, monthly closings, reports, backup/restore. |
| Sales lapangan | Mobile (`/sales/*`) | View assigned stock for the day/month, record sales, record returns/payments, submit to admin ledger, view own history. |
| System/Deployment | Infra | Run frontend, NestJS API, Redis, and persistent DB. |

**Regions**: `KALTARA`, `WAHAU`. Stock, transactions, sales, and prices are separate per region. Missing/legacy region defaults to `KALTARA`.

**Units**: `1 bungkus (pak) = 1`, `slop = 10`, `bal = 200`, `dus = 800`.

---

## 5. Current State & Architecture

### 5.1 Frontend modules
- `src/App.jsx` — routes: `/login`, `/admin/laporan-stok`, `/admin/kelola-sales`, `/admin/kelola-harga`, `/sales/catat-penjualan`. Client-side `ProtectedRoute` by role.
- `src/context/AuthContext.jsx` + `src/services/authApi.js` — JWT login/me/logout, token in `localStorage`/`sessionStorage`.
- `src/context/GudangStoreContext.jsx` — **actual ledger**: key `sentosa_gudang_v1`; products, sales, stockIn, pickups, returns, payments, closings; mutation helpers; no server sync.
- `src/context/AppStoreContext.jsx` — **parallel legacy store**: `sentosa_prices`, `sentosa_sales`, `sentosa_extra_assignments`, `sentosa_sales_sold`; plus dead `authSession`/`login`, `BASE_REPORT_ROWS`, `extraAssignments`.
- `src/utils/gudang.js` — unit conversion, region normalization, price lookup, `computeGudangMetrics` (stock, sales responsibility, receivable).
- `src/pages/AdminLaporanStokPage.jsx` — 9 tabs: Ringkasan, Gudang, Pengambilan, Stok Sales, Retur, Pembayaran, Tutup Buku, Laporan, Pengaturan (all components under `src/components/laporan/`).
- `src/pages/AdminKelolaSalesPage.jsx`, `AdminKelolaHargaPage.jsx` — master data pages wired to legacy `AppStoreContext`.
- `src/pages/SalesCatatPenjualanPage.jsx` — hardcoded mobile sales demo.

### 5.2 Backend modules
- `backend/src/auth/*` — login (identifier = email / sales ID / phone + bcrypt password), `/auth/me`, `/auth/logout`, Redis session check in `JwtAuthGuard` (`auth:session:<jti>`).
- `backend/src/users/users.service.ts` — in-memory hardcoded 5 users (1 admin, 4 sales), shared password `kanvas2026`.
- `backend/src/redis/*` — ioredis client, JSON get/set/del, ping.
- `backend/src/auth/roles.guard.ts` — `RolesGuard`/`@Roles` implemented but **never applied**.
- `GET /api/health` — reports Redis status.
- No database, no ledger endpoints, no user management endpoints.

---

## 6. What Needs to Be Fixed (Defects)

Severity: **P0** blocks correct operation; **P1** causes wrong data/money or security exposure; **P2** quality/UX.

### 6.1 Data & logic defects

| ID | Sev | Defect | Evidence / Impact | Required Fix |
|---|---|---|---|---|
| F-01 | P0 | **Two disconnected master-data stores.** Admin "Kelola Harga" edits `sentosa_prices` (per slop, e.g. `Surya 12 = 260000`); ledger reads `sentosa_gudang_v1.products` (`priceKaltara = 26000` per pack). Admin "Kelola Sales" writes `sentosa_sales` (no region, no backend account); ledger reads `sentosa_gudang_v1.sales`. | `src/context/AppStoreContext.jsx:4-17,63-71`; `src/pages/AdminKelolaHargaPage.jsx`; `src/pages/AdminKelolaSalesPage.jsx:15,38-45`; `src/context/GudangStoreContext.jsx:12-62`. Price edits never reach pickups; new sales never appear in pickup/return/payment dropdowns. | Remove `AppStoreContext` and all `useAppStore` consumers; route price and sales management to `GudangStoreContext` (then to backend API). Keep one product model priced **per bungkus/pak** per region, with modal per pak, and one sales model with `region` + linked auth account. |
| F-02 | P0 | **Sales mobile page is a static demo.** Uses `DEFAULT_SALES_PRODUCTS` (3 fixed products, fixed `carried`, fixed `price`, fixed `defaultSold`), ignores logged-in user identity/region, shows hardcoded date "Kamis, 17 Des", and saves only a 3-element count array to `sentosa_sales_sold`. | `src/pages/SalesCatatPenjualanPage.jsx:4,11,18,31-58,72-76,99,135-203`; `src/context/AppStoreContext.jsx:54-58,78-84`. Sales data never reaches admin stock, sales responsibility, closings, or receivable. | Rebuild as a real workflow backed by the ledger (see FR-SALES). |
| F-03 | P0 | **No backend persistence for business data.** Everything except auth lives in `localStorage`; no sync; data is per-browser only. | Backend modules list; `GudangStoreContext.jsx:10,93-97`. Same-browser multi-account sharing leaks admin ledger to sales role; device loss loses all data. | Implement ledger/user API + persistent DB (see Architecture Decision, §8). |
| F-04 | P1 | **Receivable is wrong in reports.** `LaporanRekapTab` computes `sisaPiutang = takenValue - totalPaid`, ignoring returns, and filters pickups/payments by selected month, so "Sisa Piutang" is period flow, not outstanding balance. `computeGudangMetrics` subtracts returns → two different numbers. | `src/components/laporan/LaporanRekapTab.jsx:19-59` vs `src/utils/gudang.js:215-227`. | Single shared function for sales account statement. Outstanding receivable = cumulative pickup value − cumulative return value − cumulative payments, independent of report period; period column shows movements. |
| F-05 | P1 | **Valuation uses current price, not pickup-time price.** Pickups snapshot `unitPrice`/`subtotal`; returns and closings recompute value with `getProductPriceByRegion` (today's price). Price changes retroactively change return value, sold value, and receivable. | `GudangStoreContext.jsx:127-141` vs `src/utils/gudang.js:173-201`; `ReturTab.jsx`; `TutupBukuTab.jsx:37`. | Snapshot `unitPrice` on every pickup item; value returns and closings from the pickup-time price (FIFO/weighted or note-linked). Never re-read current master price for historical values. |
| F-06 | P1 | **No transaction corrections.** Stock-in, pickup, return, payment, closing are append-only; no edit/void/reversal. Duplicate note numbers allowed. IDs are `Date.now()`, colliding within the same ms. Note counter `data.pickups.length + 2` can repeat after deletions. | `GudangStoreContext.jsx:108-225`; `PengambilanTab.jsx:24-26,96-112`. | UUID/ULID IDs; unique note number validation; add void/reversal (immutable entries with `reversedBy`/status); never hard-delete ledger rows. |
| F-07 | P1 | **Closing logic unguarded and double-counting.** `computeGudangMetrics` sums `soldPak` from every closing forever; saving the same `(salesId, month)` twice double-counts sales. Tutup Buku accepts `soldPak > carriedPak` (no JS clamp) and can produce negative theoretical stock. `physicalPak`/variance is stored but never used in metrics or reports. | `src/utils/gudang.js:191-225`; `src/context/GudangStoreContext.jsx:208-225`; `TutupBukuTab.jsx:33-37,68-77`. | Enforce one active closing per `(salesId, month)` (edit or reject duplicate); validate `soldPak <= carried`; persist physical stock and variance as part of state; exclude voided closings; show variance in reports. |
| F-08 | P1 | **Return validation bypass.** ReturTab checks each row against held stock individually, not aggregated per product; two rows of the same product each under the limit can together exceed held stock. Pickup tab already aggregates. | `ReturTab.jsx:37-59` vs `PengambilanTab.jsx:79-94`. | Aggregate return quantity per product (this applies across pickup-time variations) before comparing to held stock. |
| F-09 | P1 | **localStorage quota silently loses data.** Payment attachment up to 5 MB is base64-encoded into a data URL inside the JSON blob in `localStorage` (~6.7 MB). `writeStore` swallows quota errors, and the UI still shows "saved". Backup JSON embeds attachments too. | `PembayaranTab.jsx:5,43-53`; `src/utils/format.js:15-21`; `PengaturanTab.jsx:83-92`. | Store attachments in IndexedDB (or server object storage); surface write failures; enforce total quota and per-file limits; exclude/reference attachments sensibly in backup. |
| F-10 | P1 | **Master-data deletes orphan transactions.** Deleting a product or sales leaves historical rows; metrics silently skip missing sales (`if (!s) return`) so receivables vanish from totals; deleted product loses stock quantity tracking while value remains counted. | `GudangStoreContext.jsx:250-255,279-284`; `src/utils/gudang.js:160-189`. | Soft-delete/archive master data; block delete when referenced by transactions (or require archive); ledger rows store denormalized names and snapshots. |
| F-11 | P1 | **Hardcoded users and shared password.** Five users in source with bcrypt hash of `kanvas2026`; login page prefills admin credentials. No registration/password-change endpoint; new sales accounts exist only in browser storage. | `backend/src/users/users.service.ts:24-74`; `src/pages/LoginPage.jsx:10-11`. | Users persisted in DB; admin-only user management API (`POST/PATCH /users`, reset password, deactivate); remove prefilled credentials and seeded default password from production; force initial password change. |
| F-12 | P1 | **`RolesGuard` never applied.** Implemented `@Roles` decorator unused; once ledger endpoints exist, any authenticated user could call admin APIs unless guards are added. | `backend/src/auth/roles.guard.ts`; grep: only referenced in `auth.module.ts`. | Apply `JwtAuthGuard` + `RolesGuard` on every business controller; admin-only for ledger mutations, sales read limited to own `salesId`/region. |
| F-13 | P2 | **Dead/legacy code & dependency bloat.** `authSession`/`login` in `AppStoreContext`, `BASE_REPORT_ROWS`, `extraAssignments`/`addAssignment` unused; root `package.json` depends on `@nestjs/*`, `ioredis`/`cache-manager` packages that belong in `backend/` (and bogus `nestjs@0.0.1`). | `src/context/AppStoreContext.jsx:19-52,86-125`; root `package.json:11-20`. | Remove dead code; remove backend dependencies from root package; keep one dependency boundary per app. |
| F-14 | P2 | **Secrets and env files committed.** `.gitignore` only ignores `node_modules`; `backend/.env` with JWT secret is tracked; `.env.example` contains a real-looking dev secret. | `.gitignore:1`; `backend/.env:1-8`. | Ignore `.env`, `dist`, build output; rotate secrets; provide `.env.example` with placeholders; fail startup if `JWT_SECRET` is default in production. |
| F-15 | P2 | **Redis fragile at startup.** `lazyConnect` + `retryStrategy` returns `null` after 5 attempts, permanently stopping reconnect; login hard-fails with 503 when Redis down. | `backend/src/redis/redis.service.ts:18-41`; `auth.service.ts:33-39`. | Configurable unlimited/backoff reconnect, readiness check, clear health status, document `docker compose up -d redis`; optional dev fallback documented or removed deliberately. |
| F-16 | P2 | **No validation / sanitization depth.** `sanitizeLoadedData` validates only array-ness and region; malformed backup can crash metrics/render. Backup restore has no schema/version check and no confirmation on overwrite. | `GudangStoreContext.jsx:66-90`; `PengaturanTab.jsx:100-114`. | Versioned backup schema with validation, magic/version field, confirm before replace, clear error messages. |
| F-17 | P2 | **Inconsistent UI copy & demo leftovers.** Admin price page is "per slop" while ledger is per pack; AdminKelolaSales areas are `Semarang Barat/Timur/Ungaran/Kendal/Demak` while ledger uses KALTARA/WAHAU; AdminLayout says "Admin Gudang"; login/sales copy says "slop" for quantities stored in packs. | `AdminKelolaHargaPage.jsx:48-50,98,118`; `AdminKelolaSalesPage.jsx:6-12`; `src/components/AdminLayout.jsx:77`; `SalesCatatPenjualanPage.jsx:103`. | Align terminology to design system: sell per pack (`bungkus`) with unit breakdown, regions KALTARA/WAHAU, role label from authenticated user. |
| F-19 | P2 | **Missing operational basics.** No README/setup docs, no tests, no lint config, no CI, no error boundary, no 404 page, no print stylesheet (`@media print` absent; relies on Tailwind `print:` classes and only renders active tab). | Repo root; `src/index.css`; `LaporanRekapTab.jsx:126-135`. | Add README, ESLint/Prettier, Vitest/RTL + backend e2e, CI workflow, print CSS (`@page`, A4), error boundary. |
| F-20 | P2 | **Google Fonts / Material Symbols loaded from network**, contradicting offline-first claim. | `index.html:7-22`. | Self-host fonts/icons or declare online requirement explicitly. |

### 6.2 Backend hardening items
- `main.ts`: add `helmet`, login rate limiting (`@nestjs/throttler`), `forbidNonWhitelisted` option or strict DTOs, shutdown hooks.
- `auth.service.ts`: do not cache full `UserRecord` including `passwordHash` in Redis keyed by identifier (cache public projection or invalidate on change); add logout-all per user (session index).
- `LoginDto` identifier/password length bounds.
- `RolesGuard` + `JwtAuthGuard` consistency once business APIs land.
- Health endpoint should return non-200 or explicit `degraded` when Redis is down if used by load balancer.

---

## 7. What Needs to Be Added (Feature Requirements)

### 7.1 Architecture decision

**Decision: move the ledger to the backend as source of truth; keep browser storage for auth token and offline draft/cache only.**

Rationale: the current `localStorage`-only ledger cannot support multi-device admin/sales use, server-side role enforcement, accounting consistency, or durable attachments. The NestJS backend and Redis already exist.

Recommended stack: NestJS + Prisma/Drizzle + SQLite (single-office deployment) or PostgreSQL (multi-office); Redis stays for sessions/cache. Frontend keeps `AuthContext`; ledger contexts replaced by API services and React Query (or equivalent fetch cache). If true offline-first on sales phones is mandatory, add IndexedDB outbox queue with retry and conflict policy; this is a separate epic (see Roadmap).

### 7.2 Functional requirements

#### FR-AUTH — Authentication & accounts
- Admin can list/create/update/deactivate sales accounts; creation returns one-time initial credentials; password reset supported.
- All users can change own password; logout revokes session; optional "logout all devices".
- Roles enforced server-side: `admin` full access; `sales` access only own stock, sales entries, payments, and returns.
- Remove default credentials from source/UI; no credentials prefilled.
- Remember-me semantics documented; token storage strategy defined (httpOnly cookie preferred; if localStorage, accept XSS tradeoff documented).

#### FR-MASTER — Products & sales master data
- Product fields: id, name, `priceKaltara` (Rp/pack), `priceWahau` (Rp/pack), `modalPerPak` (optional per-region modal), active flag.
- Sales fields: id, name, `region`, linked user account, active flag.
- CRUD via authenticated API; region validation; unique product name (case-insensitive); archive instead of hard delete if referenced.
- Price changes affect only future pickups; historical transactions keep snapshot prices.

#### FR-STOCK — Warehouse stock-in
- Record stock-in per region/product with date, qty + unit (`bungkus|slop|bal|dus`), computed `totalPak`, `modalPerPak`, note/reference.
- Stock-in entry is immutable; corrections via void/reversal entry referencing original.
- Warehouse stock = sum(stock-in) − sum(pickups) + sum(good returns); damaged returns tracked separately per region/product.
- Prevent pickup/return operations that would drive stock negative; show available stock live.

#### FR-PICKUP — Pickup notes
- Unique note number (validated); date; sales (region locks pricing); multiple product lines with `dus/bal/slop/bungkus` breakdown.
- Snapshot unit price per item and note total value; deduct warehouse stock atomically.
- Pickup can reference Sales-held stock; sales can only view own pickups.
- Void/reversal supported with audit trail (reason, actor, timestamp).

#### FR-RETUR — Sales returns
- Return per sales with optional origin pickup number; line items with qty/unit, condition `baik`/`rusak`.
- Validate aggregated returned quantity per product <= sales-held quantity.
- Good returns increase warehouse stock; damaged returns increase damaged stock only.
- Valuation uses pickup-time price; explicit refund/receivable credit.

#### FR-PAY — Payments
- Types: `cash` (sales proceeds deposit) and `cicilan` (receivable installment); date, sales, amount > 0, reference, customer, note, attachment (JPG/PNG/PDF ≤ 5 MB).
- Overpayment policy defined (reject or allow credit) and enforced.
- Attachments stored durably (IndexedDB client / server filesystem/object storage), never inline in `localStorage`.
- History lists attachment link, type, reference; sales sees own payments.

#### FR-CLOSE — Monthly closing
- Per sales + month: input actual sold qty per product and physical stock on hand; system computes theoretical stock, variance, sold value.
- One active closing per `(salesId, month)`; duplicate is editable or rejected. Closing can be reopened by admin with audit log.
- Closing affects sales-held stock and sold totals; persistence of physical/variance.
- Lock month optionally: after closing, new back-dated entries for that month require reopening/adjustment.

#### FR-REPORT — Reports
- Shared account-statement calculation (cumulative pickup value, return value, cash paid, installments, outstanding receivable).
- Period filters (month range, region, sales) show movements; balance shown is as of end of selected period, computed from all history up to that date.
- Monthly recap A4 print/PDF with proper `@page` CSS; CSV/Excel export.
- Stock card/mutation log per product/region; sales responsibility summary; closing variance report; receivable aging (optional P2).

#### FR-SALES — Sales mobile workflow
- Logged-in sales user sees only own assigned stock (from pickups/returns/closings), own region prices, and today's date.
- Record daily sold quantities per product (defaulting from actual assigned stock), optional notes, submit to ledger; admin immediately sees it.
- Submit payments/returns from mobile (P2) or view own payment history.
- Offline draft save on device (localStorage/IndexedDB) and retry submission when online (P2).

#### FR-MASTER-ADMIN — Settings & backup
- App title/report name persists.
- Backup exports versioned JSON of master data + transactions (+ attachment references); restore validates schema, shows summary, confirms before overwrite; reset data requires confirmation.
- If backend persistence is live, backup/restore is mainly for migration/export; admin disaster recovery uses DB backup.

### 7.3 Non-functional requirements
- **Correctness**: all monetary math in integer rupiah; single pure calculation module tested with edge cases (voids, returns after price change, duplicate rows, month boundaries).
- **Validation**: forms reject empty/invalid values; server validates DTOs; errors shown inline, not swallowed.
- **Security**: secrets out of repo; bcrypt; rate-limited login; role checks server-side; no weak default passwords; XSS-safe rendering.
- **Performance**: dashboard/report queries under 500 ms for hundreds of transactions; pagination for payment/activity lists.
- **Offline**: define scope explicitly; at minimum fonts self-hosted and UI usable on flaky network.
- **Observability**: structured logs, health endpoint, error reporting.
- **Quality**: unit tests for `utils/gudang.js` math and ledger services; integration tests for auth + role enforcement; Playwright/RTL smoke for admin monthly flow and sales flow; CI on push.

---

## 8. Data Model (Target)

```
users(id, identifier, phone, name, role, area, region, password_hash, active, must_change_password)
products(id, name, price_kaltara, price_wahau, modal_per_pak, active)
sales(id, name, region, user_id, active)          -- or unify into users with role=sales
stock_in(id, region, date, product_id, qty, unit, total_pak, modal_per_pak, note, created_by, status, reversed_by_id)
pickups(id, note_number UNIQUE, date, sales_id, region, total_value, created_by, status)
pickup_items(id, pickup_id, product_id, dus, bal, slop, bungkus, total_pak, unit_price, subtotal)
returns(id, date, sales_id, region, origin_note_number, note, created_by, status)
return_items(id, return_id, product_id, qty, unit, total_pak, condition, unit_price)
payments(id, date, sales_id, region, type, amount, ref_number, customer_name, note, attachment_id, created_by)
closings(id, month, sales_id, region, total_sold_value, status, created_by)
closing_items(id, closing_id, product_id, carried_pak, sold_pak, theoretical_pak, physical_pak, variance_pak, unit_price, sold_value)
attachments(id, name, mime, size, storage_key | blob)
audit_log(id, actor_id, action, entity, entity_id, before_json, after_json, reason, created_at)
```

Derived (not stored):
- `warehouse_stock[region][product] = Σ stock_in − Σ pickup_items + Σ good return_items`
- `sales_held[region][sales][product] = Σ pickup_items − Σ return_items − Σ closing sold_pak`
- `receivable[sales] = Σ pickup total_value − Σ return value − Σ payments` (pickup-time prices)

Keep existing `utils/gudang.js` pure helpers as the reference implementation, port the formulas to backend and tests.

---

## 9. Milestones / Roadmap

### M0 — Stabilize current app (P0 fixes, ~1 sprint)
- Unify master data: delete `AppStoreContext`; wire `AdminKelolaHargaPage`/`AdminKelolaSalesPage` to `GudangStoreContext` (per-pack prices, KALTARA/WAHAU, region field).
- Fix receivable calculation, pickup-time valuation, return aggregation, duplicate closing guard, sold validation.
- Add UUID IDs, unique note numbers, archive rules, quota error surfacing, IndexedDB attachments.
- Remove dead code, commit hygiene (.gitignore), README, tests for `gudang.js`.

### M1 — Backend ledger API + DB (P0)
- DB schema + migrations; seed script (no hardcoded password); auth uses DB users.
- Endpoints for products, sales/users, stock-in, pickups, returns, payments, closings, reports.
- Apply `JwtAuthGuard` + `RolesGuard`; sales-own scoping; audit log; void/reversal.
- Frontend migrates from localStorage ledger to API.

### M2 — Real sales mobile workflow
- Sales page driven by assigned stock/region and authenticated user; daily sold submission; payment/return/history views; offline draft queue.

### M3 — Reporting, hardening, release
- Account statement, stock card, variance report, CSV/Excel, print CSS; rate limiting/helmet; CI; e2e smoke; backup/restore versioning; deployment docs.

---

## 10. Acceptance Criteria (Verification)

1. Admin adds product with KALTARA/WAHAU prices; pickup for KALTARA sales uses KALTARA price; later price change does not alter existing pickup/return/closing values.
2. Pickup exceeding warehouse stock is blocked with message naming product, available qty, requested qty.
3. Return with two rows for same product exceeding held stock is blocked.
4. Sales user logs in on mobile and sees their real carried stock and region; saving sold qty appears in admin Stok Sales / Tutup Buku and does not touch another sales user's data.
5. Saving closing for same sales+month twice does not double-count sold; sold > carried is rejected.
6. Report receivable for a sales with pickup, return, cash, installment ties out against shared calculation, including after a price change.
7. Payment with 5 MB attachment saves and restores without silent loss; storage write failure shows an error.
8. Sales user calling an admin endpoint receives 403; unauthenticated request receives 401.
9. Deleting/archiving product or sales with history preserves historical report rows.
10. Test suite runs in CI and covers calculation edge cases and role enforcement.

---

## 11. Open Questions

- Is the deployment strictly offline-first (sales phones without reliable internet), or can M1 require online connectivity?
- Database preference: SQLite single-host vs PostgreSQL; who hosts?
- Should cash deposits automatically reduce receivable only after sales closing confirms sold quantity, or immediately as currently?
- Is damaged stock ever returned to supplier/written off? Need a write-off/inventory adjustment feature?
- Should sales be allowed to enter payments/returns themselves or admin-only?
- Tax/rounding requirements for rupiah values (per pack prices appear integer; closing totals may be fractional if slop pricing differs)?
