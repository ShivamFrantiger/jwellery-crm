# Project Brain

A one-stop brief on what this project is, who it's for, and how the pieces fit together. For the exhaustive DB schema reference see `docs/database.md`; for the file-by-file layout see `docs/architecture.md`; for contributor/agent working rules see `../CLAUDE.md`.

## What this is

A CRM + daily-operations tool for a single jewelry shop ("Swarna Atelier Jewellers"). It is built with Next.js (App Router) and MongoDB Atlas (via Mongoose) and runs as one full-stack app — no separate backend service.

The shop's workflow it digitizes:

1. **Every morning**, the jeweler enters the day's district gold rate (per tola) and default making charges into the system (the "Shop Desk" home page).
2. **A customer can submit their own order request** by logging into the client portal with just their phone number (new phone → quick name signup; known phone → straight in) and describing the jewelry they want (item, weight, purity) plus any old gold they'll trade in — no pricing involved on their end.
3. **Staff review and price it**: on the order's detail page, staff enter that day's gold rate and making charges (and assess old-gold depreciation %), then confirm — turning the request into a real priced order and bill. Staff can also create a fully-priced order directly themselves (the original flow) without a customer request first.
4. **While the piece is being made**, staff track its status (`quote_requested → pending → with_maker → ready → delivered`, or `cancelled`) and expected/actual delivery dates.
5. **Payments** can be added incrementally or settled in full against the order's remaining balance.
6. **Reporting**: the shop needs to know, for any given day, how much raw gold it must newly source — i.e. gold ordered by customers minus old gold received as trade-ins that day ("net gold needed"). It also wants cumulative revenue/outstanding-balance views, both shop-wide and per customer. Unpriced quote requests are excluded from these numbers until confirmed.
7. **Customer portal**: logged-in customers see their own order history and status; staff can also look up any customer by phone number for a full passbook view.

## Why it's built this way

- **Snapshot pricing**: gold rates fluctuate daily, but a bill must never retroactively change. So the daily rate/making-charge "constants" are copied onto each order (and its items/old-gold entries) at creation time, not referenced live. See `docs/database.md` §1.3 and `CLAUDE.md`.
- **Phone number as customer identity**: customers log into the portal with just their phone number — no password/OTP. The shop identifies customers by phone number (normalized to strip formatting) everywhere, both for staff lookup and for customer login.
- **Two separate, lightweight auth systems**: a single shared password gates the entire staff side (no per-staff accounts — this is a single-shop tool, not multi-tenant); a phone-only session gates the customer portal. Both are signed httpOnly cookies with no external auth library — see `CLAUDE.md` → Auth.
- **Quote requests as a deliberate pricing gap**: letting customers submit requests without seeing shop-internal pricing required one exception to "always snapshot a real rate" — a `quote_requested` order stores all pricing fields as zero until staff confirm it. This status is excluded from every revenue/gold-demand number until it's priced, so it never pollutes reporting.
- **Everything server-rendered**: pages are Next.js Server Components that call the data layer directly (no client-side fetching for initial reads); mutations (creating orders, updating status, recording payments, updating daily rates) go through small `/api/*` route handlers called from client components, followed by `router.refresh()`.
- **Graceful no-DB mode**: if `MONGODB_URI` isn't configured, pages still render (showing a `DatabaseBanner`) and the order builder still works as a live pricing calculator — it just can't persist. This matters for demoing/dev without needing an Atlas cluster immediately.

## Core concepts / vocabulary

- **Tola**: the unit of gold weight used throughout (1 tola = 11.664 g). All weights are stored/displayed in tola, rounded to 4 decimals.
- **Constants**: the shop's current daily gold rate + default making charges (singleton document, upserted each morning).
- **Order**: one customer transaction/bill. Has snapshotted rate, aggregated totals, advance payment, old-gold credit, computed remaining balance, and a maker/delivery status.
- **Order item**: one jewelry piece/line within an order (name, qty, weight, purity, making charges, computed amounts).
- **Old gold**: a trade-in entry attached to an order — weight/purity/depreciation % — credited against the bill.
- **Net gold needed**: `requested_gold_tola − old_gold_received_tola` for a given day/period; the core number the "Gold Demand" report answers.
- **Remaining amount**: `total_amount − advance_amount − total_old_gold_value` on an order; what the customer still owes.
- **Quote request**: a customer-submitted order sitting in `status: 'quote_requested'` with item specs but zero pricing, awaiting staff to set rates and confirm it.

## Main user-facing flows (pages)

Staff side (behind the shared admin password, `/admin/login`):

| Route | Purpose |
|---|---|
| `/` (Shop Desk) | Morning rate entry, today's gold-demand snapshot, recent orders, with-maker queue |
| `/orders/new` | Build and submit a new, already-priced customer order (live pricing preview, old gold, advance, maker timeline) |
| `/orders` | Filterable list of all orders (by status / phone / date) with a "Manage / Bill" link per order |
| `/orders/[id]` | Single order: `QuoteConfirmPanel` (auto-fills today's dashboard rates as editable defaults + confirm) if it's a pending quote request, otherwise the normal status/payment management panel — plus full printable invoice (auto-filled for quotes with 0 fallback, including 18% GST & Grand Total) |
| `/reports` | Daily gold demand table + shop-wide cumulative totals, filterable by date range |
| `/customers` | Searchable CRM directory of all customers with aggregate stats |
| `/customer` | Staff phone-number lookup: any customer's full passbook (orders, old gold, totals) |

Customer side (behind a phone-only session, `/portal/login`):

| Route | Purpose |
|---|---|
| `/portal` | The logged-in customer's own order list and statuses |
| `/portal/orders/new` | Submit a new order request — item specs + optional old gold, no pricing fields |
| `/portal/orders/[id]` | Read-only status/detail view of one of the customer's own orders; pricing hidden until confirmed |

## Data flow (mutation examples)

**Staff places a fully-priced order**: `OrderBuilderForm` (client) computes a live price preview locally using the same pure functions as the server (`src/lib/pricing.ts`) → POSTs to `POST /api/orders` → validated by `createOrderSchema` (Zod) → `createOrderTransactional()` in `src/lib/queries.ts` does the real pricing computation server-side, upserts the customer, and writes `Order` + `OrderItem`s + `OldGold` entries inside one Mongoose transaction → affected pages are revalidated → client is redirected to `/orders/[id]`.

**Customer submits a request, staff confirm it**: `CustomerOrderForm` (client, logged into the portal) POSTs to `/api/portal/orders` → `createQuoteRequest()` writes an `Order` (`status: 'quote_requested'`) plus `OrderItem`/`OldGold` docs with every pricing field zeroed → staff open it from `/shop/orders/[id]`, see `QuoteConfirmPanel` with today's dashboard `gold_rate_per_tola`, `making_charge_per_piece`, and `making_charge_per_tola` auto-filled (and editable) and the bottom printable bill pre-calculated with 18% GST (falling back to `0` if constants aren't set) → PATCHes `/shop/api/orders/[id]/confirm` → `confirmQuoteOrder()` overwrites those same item/old-gold docs' pricing fields in place (reusing `calculateOrderItemPricing`/`calculateOldGoldValue`/`calculateOrderTotals`) inside a transaction and flips status to `pending`/`with_maker` → the order is now indistinguishable from a staff-created one.

## Known constraints / things to keep in mind

- Requires a MongoDB Atlas **replica set** (not a standalone instance) because order creation (and quote confirmation) use multi-document ACID transactions.
- Auth is intentionally minimal: one shared password for all shop staff (no per-staff accounts/audit trail), and phone-only login for customers (no password/OTP — anyone who knows a customer's phone number can act as them in the portal). Acceptable for a trusted single-shop deployment; revisit if this ever needs to be internet-facing at scale.
- Order totals are stored, not derived live; anything that edits items/old-gold after order creation must also recompute and persist the parent order's totals (see `updateOrder` and `confirmQuoteOrder` in `src/lib/queries.ts`).
- Automated tests only cover the pure pricing/validation logic (`src/lib/pricing.test.ts`, `src/lib/validation.test.ts`) — there is no test coverage for the DB/transaction layer, auth, or UI.
