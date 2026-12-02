# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

A Next.js (App Router) CRM/automation app for a jewelry shop ("Swarna Atelier Jewellers"). Tracks customers, daily gold rates, orders (with line items and old-gold trade-ins), and generates daily gold demand reports. Uses MongoDB Atlas via Mongoose.

## Commands

- `npm run dev` — start dev server (Turbopack)
- `npm run build` — production build
- `npm run start` — run production build
- `npm run lint` — ESLint
- `npm run test` — runs `tsx --test src/lib/pricing.test.ts src/lib/validation.test.ts` (Node's built-in test runner via `tsx`)
  - To run a single test file: `tsx --test src/lib/pricing.test.ts`

Requires `MONGODB_URI` in `.env.local` (see `src/lib/db.ts`). Without it, `isDatabaseConfigured()` returns false and routes/pages degrade gracefully via `safeQuery` instead of throwing.

Also requires `SESSION_SECRET` (signs session cookies) and `ADMIN_PASSWORD` (shared staff login) — see Auth below.

## Architecture

### Domain model (full reference: `docs/database.md`)

Exactly 5 MongoDB collections, defined as Mongoose schemas in `src/models/`: `Customer`, `Constant`, `Order`, `OrderItem`, `OldGold` (barrel-exported from `src/models/index.ts`).

- **Snapshot pattern**: `Constant` holds the shop's *current* gold rate and default making charges, set each morning. When an order is created, the active rate/charges are copied (snapshotted) onto the `Order`, its `OrderItem`s, and `OldGold` entries. Editing `Constant` later never changes historical orders.
- **Aggregation, not stored rollups**: `Order` totals (`total_gold_tola`, `total_amount`, `remaining_amount`, etc.) are computed server-side at write time from child `OrderItem`/`OldGold` docs (see `calculateOrderTotals` in `src/lib/pricing.ts`) and stored on the order doc directly — there are no live-recomputed virtuals, so any code that mutates items/old-gold after creation must also recompute and persist the parent order's totals (see `updateOrder` in `src/lib/queries.ts` for the payment/remaining-amount case).
- **Units**: weight is stored in `tola` (1 tola = 11.664g per `SHOP_CONFIG.tolaToGrams`), rounded to 4 decimals (`roundTola`); currency rounded to 2 decimals (`roundCurrency`). Always use these helpers from `src/lib/pricing.ts` rather than rounding inline.
- **Multi-document writes are transactional**: creating an order touches `customers` (upsert by normalized phone), `orders`, `order_items`, and optionally `old_gold` inside a single `mongoose.startSession()` / `session.withTransaction()` block (`createOrderTransactional` in `src/lib/queries.ts`). Requires an Atlas replica set — follow this pattern for any new multi-collection write.
- Order `status` lifecycle: `quote_requested → pending → with_maker → ready → delivered`, or `cancelled` at any point. `quote_requested` is the entry status for customer-self-placed orders (see Auth below) and, like `cancelled`, is excluded from gold-demand and revenue aggregations everywhere in `src/lib/queries.ts` (both statuses are unpriced/non-final). Status metadata (labels, badge classes) lives in `src/lib/order-status.ts`.

### Auth

Two independent, cookie-based auth systems, both implemented in `src/lib/session.ts` (HMAC-signed httpOnly cookies via Web Crypto — no external auth library) and enforced in `src/proxy.ts` (Next's `middleware`/`proxy` file convention; this repo is on Next 16, which renamed `middleware.ts` → `proxy.ts` and the exported function to `proxy`):

- **Staff/admin**: a single shared password (`ADMIN_PASSWORD` env var) protects `/`, `/orders`, `/reports`, `/customers`, `/customer`, and their `/api/*` counterparts. Login at `/admin/login` → `POST /api/admin/auth/login` sets an `admin_session` cookie. No per-staff accounts.
- **Customer portal**: phone-only, no password/OTP. `/portal/**` and `/api/portal/**` require a `customer_session` cookie. Login at `/portal/login`: `POST /api/portal/auth/check` looks up the phone; existing customers go straight through `POST /api/portal/auth/login`, unknown phones get a name field and `POST /api/portal/auth/signup` (which upserts the `Customer` and logs in).
- Both cookie types are verified by the same `verifySession()` — it's edge/Node-runtime agnostic (Web Crypto, not `node:crypto`) so it works unmodified inside `src/proxy.ts`.

### Customer self-service quote requests

Customers can submit their own order request from `/portal/orders/new` (`src/components/CustomerOrderForm.tsx` → `POST /api/portal/orders`) without ever setting pricing — only item specs (name/qty/weight/purity) and optional old-gold weight/purity. This calls `createQuoteRequest()` in `src/lib/queries.ts`, which creates an `Order` with `status: 'quote_requested'` and **all pricing fields zeroed** (`gold_rate_per_tola`, every `OrderItem`'s making-charge/amount fields, every `OldGold` entry's rate/depreciation/amount) — deliberately violating the "always snapshot a real rate" rule from the Domain model section above, scoped to this one status.

Staff confirm it from the normal `/orders/[id]` page: when `order.status === 'quote_requested'`, that page renders `QuoteConfirmPanel` instead of `OrderManagementPanel`. Submitting it calls `confirmQuoteOrder()` in `src/lib/queries.ts`, which — inside a transaction, like `createOrderTransactional` — overwrites the existing `OrderItem`/`OldGold` docs' pricing fields in place (not re-created) using the same `calculateOrderItemPricing`/`calculateOldGoldValue`/`calculateOrderTotals` helpers, then flips `status` to `pending` or `with_maker`. After this point the order behaves identically to a staff-created one.

### Layering

- `src/models/` — Mongoose schemas/types only.
- `src/lib/db.ts` — connection caching on `globalThis` (required for Next.js serverless/hot-reload) + `DatabaseNotConfiguredError`/`isDatabaseConfigured()` for graceful degradation when `MONGODB_URI` is unset.
- `src/lib/safe-query.ts` — `safeQuery()` wraps a DB call and returns a `{ok, data}`/`{ok:false, configured, error}` union; used by server components/pages so missing/broken DB config renders an empty/error state instead of crashing the page.
- `src/lib/queries.ts` — all actual data access: raw Mongoose/aggregation queries plus mapping raw docs to DTOs (`src/lib/types.ts`). This is the only place that should import `src/models` directly for reads/writes; routes and pages call into here.
- `src/lib/validation.ts` — Zod schemas for API input (`createOrderSchema`, `updateOrderSchema`, `constantsSchema`, etc.), generally with `z.coerce.number()` for form/JSON inputs.
- `src/lib/api-response.ts` — `AppError` (thrown for domain errors with a status/code) and `handleApiError()` which all `src/app/api/**/route.ts` handlers should wrap their logic in via try/catch; maps `ZodError`, `AppError`, and `DatabaseNotConfiguredError` to appropriate HTTP responses.
- `src/app/api/**` — thin route handlers: parse/validate input with a Zod schema, call a `queries.ts` function, `revalidatePath()` affected pages, return via `NextResponse.json`.
- `src/app/**/page.tsx` — server components that call `queries.ts`/`safeQuery` directly (no internal fetch to own API routes for reads).
- `src/components/` — client/presentational components (order builder form, status badges, phone lookup, etc.).

### Conventions

- DTOs returned to the UI (`src/lib/types.ts`) always serialize ObjectIds to strings and Dates to ISO strings — never leak raw Mongoose docs/lean objects past `queries.ts`.
- Phone numbers are normalized via `normalizePhone()` (strips non-digits, preserves leading `+`) before storage/lookup — `Customer.phone` is unique on the normalized form.
- Shop-wide constants (name, district, currency symbol, timezone, tola↔gram ratio) live in `src/lib/config.ts` (`SHOP_CONFIG`), overridable via env vars.
