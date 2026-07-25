# MotoRush

Ride-sharing + shop-delivery platform for Douala, Cameroon ("Fast rides, smart deliveries"). React + Vite + TypeScript SPA on Supabase (Postgres + Auth + Realtime + Storage), deployed to Vercel.

## Stack

- **Frontend**: React 18 + TypeScript + Vite. No react-router — custom hash-free router in [src/router.tsx](src/router.tsx) (`usePath`, `navigate`, `Link`) driven by `window.history`/`popstate`.
- **Backend**: Supabase project **"spiddy ride"**, ref `ugyezqqxxrmnrgvsxjqn`, region eu-west-2. Credentials in `.env` (gitignored). Free tier — **auto-pauses after ~1 week of inactivity**.
- **Hosting**: Vercel, live at `spiddy-ride.vercel.app`. Config in [vercel.json](vercel.json) (SPA rewrites to `index.html`).
- **Routing/role-gating**: top-level switch in [src/App.tsx](src/App.tsx). `ProfileContext` loads the signed-in user's `profiles` row on session restore/auth-state-change and auto-redirects `/` or `/login` to the role's home route.

## Roles

Four `profiles.role` values: `customer`, `driver`, `shop`, `admin`. Each has its own portal and its own top-level page:

| Role | Page | Route | Notes |
|---|---|---|---|
| customer | [src/pages/Customer/Customer.tsx](src/pages/Customer/Customer.tsx) | `/customer` | also browses shops at `/customer/shops` |
| driver | [src/pages/Driver/Driver.tsx](src/pages/Driver/Driver.tsx) | `/driver` | gated on `drivers.approved`; admin approves via Admin panel |
| shop | [src/pages/ShopOwner/ShopOwner.tsx](src/pages/ShopOwner/ShopOwner.tsx) | `/shop-owner` | added 2026-07-25, see below |
| admin | [src/pages/Admin/Admin.tsx](src/pages/Admin/Admin.tsx) | `/admin` | separate `AdminAuthContext`; **there is intentionally only one admin account** (`admin@motorush.cm`) — admin never owns a shop |

Signup for customer/driver/shop all happens from the single [Login.tsx](src/pages/Login/Login.tsx) page (`Sign up as Customer` / `Become a Driver` / `List Your Shop` buttons). Admin has no self-serve signup — it's provisioned directly in the DB.

## Database

Schema lives in [supabase/schema.sql](supabase/schema.sql) (run once, base tables + RLS). Seed data in [supabase/seed.sql](supabase/seed.sql). Additional fix-up SQL files (`rls-fixes.sql`, `messaging.sql`, `storage.sql`) layer on top — apply in the order implied by their content if rebuilding from scratch.

**[supabase/shop-owner-migration.sql](supabase/shop-owner-migration.sql)** (added 2026-07-25, already applied to the live project) adds the `shop` role:
- Extends `profiles.role` check constraint to include `'shop'`.
- New RLS policies: shop owner can insert their own `shops` row, manage (`all`) their own `products`, and select/update `orders`/`order_items` that belong to their shop (matched via `shops.owner_id = auth.uid()`).
- Extends the `handle_new_user()` trigger: on signup with `role: 'shop'` in `raw_user_meta_data`, auto-creates a `shops` row (`owner_id`, `name` from `shop_name`, `category` from `shop_category`, `zone` from `shop_zone`, `status: 'closed'` by default — owner opens it from their dashboard).

Signup flow: [auth.service.ts](src/services/auth.service.ts) `signUpShop()` calls `supabase.auth.signUp` with that metadata; the DB trigger does the rest (mirrors how `signUpCustomer`/`signUpDriver` already worked).

Shop owner's own data layer: [src/services/shopOwner.service.ts](src/services/shopOwner.service.ts) — `getShopByOwner`, `updateShop`, product CRUD, `getShopOrders`/`updateShopOrderStatus`/`subscribeToShopOrders` (realtime). `ProfileContext` loads `shopRecord` (the owner's `shops` row) when `profile.role === 'shop'`, same pattern as `driverRecord` for drivers.

The `ShopOwner` dashboard has three tabs: **Orders** (live, order-status advance buttons: pending → accepted → preparing → ready, plus cancel), **Products** (add/edit-price/toggle-availability/delete), **Settings** (name/category/zone/closing time) — plus an Open/Close toggle in the header. If admin suspends the shop (`shops.status = 'suspended'`, via existing `admin.service.ts` `suspendShop`), the owner sees a locked "Shop Suspended" screen instead (mirrors the driver "pending approval" gate).

## Order fulfillment & delivery trust chain (added 2026-07-25)

Shop orders used to dead-end at `ready` — no driver could ever see or claim one, and customers had no order-tracking screen at all (orders vanished after checkout). Fixed with a full driver-fulfillment + verification-chain build:

- **[src/services/deliveries.service.ts](src/services/deliveries.service.ts)** — the driver-side data layer for `orders` (a third per-role service file alongside `shops.service.ts`=customer and `shopOwner.service.ts`=shop-owner; this codebase never cross-imports between service files, small helpers get duplicated instead — see `getDeliveryProofUrl` existing in three places). `getClaimableOrders`/`claimOrder` mirror `rides.service.ts`'s `getOpenRidesForDriver`/`assignDriverToRide`, but `claimOrder` checks the affected row and returns an explicit "already claimed" error instead of silently no-op'ing.
- **Driver UI**: [src/pages/Driver/Driver.tsx](src/pages/Driver/Driver.tsx) gained a `rides | deliveries` mode (tab strip in `DriverDashboard.tsx`, reusing the `.auth-tabs` classes). New [DriverDeliveries.tsx](src/pages/Driver/DriverDeliveries.tsx) handles claim → photo-proof upload → confirm pickup → code entry to complete.
- **Customer UI**: `Customer.tsx`'s `Rides` tab now has a Rides/Orders sub-toggle, plus a live active-order card on Home (parallel to the existing active-ride card) showing status, the driver's pickup photo, the delivery code, and a "scan driver's QR" button.
- **Verification is server-enforced, not client-enforced** — two `security definer` RPCs, `verify_delivery_code(order_id, code)` and `verify_delivery_qr(order_id, scanned_driver_id)`, are the *only* things that can flip an order to `completed`. This matters because the existing "driver sees own orders" RLS policy exposes the plaintext `orders.delivery_code` column to whichever driver claimed it (RLS is row-level, not column-level) — a plain client-side `update` would let a driver read and skip the code entirely. Each RPC re-implements its own `auth.uid()` check in the `WHERE` clause. Driver's QR payload is just `MOTORUSH-DRIVER:{driverId}` (no signature needed — the RPC cross-checks against the order's real `driver_id`, which was only ever set through the RLS-guarded claim flow).
- **Photo proof**: private `delivery-proofs` Storage bucket, folder-keyed by **order id** (not `auth.uid()` — customer/driver/shop-owner/admin all need read access to one order's folder). Driver uploads via the same `<input type="file" accept="image/*" capture="environment">` pattern as `DriverDocuments.tsx`.
- **Migrations** (already applied live, in order): `supabase/driver-order-claim-migration.sql` (tightens an `rls-fixes.sql` policy), `supabase/delivery-trust-migration.sql` (columns + bucket + RPCs), `supabase/ride-location-migration.sql` (ride lat/lng + `passenger_count`/`has_luggage`).
- **QR libs**: `qrcode` (generation, `src/components/DriverQrModal.tsx`) + `jsqr` (pure decode, paired with hand-rolled `getUserMedia` capture in `src/components/QrScanModal.tsx`) — chosen over a bundled scanner widget like `html5-qrcode` so the scan UI matches this app's existing hand-rolled modal look (`MapModal.tsx`, `ChatModal.tsx`).
- Full lifecycle (order → shop prep → driver claim → both verification paths, including a spoofed-QR rejection) was tested end-to-end against the live DB with real JWTs for `customer1`/`shop1`/`driver1`/`driver2`, confirming RLS/RPC behavior — see git log `aaa3f80` for the exact test script if this needs re-running.

**Ride capacity**: `rides` gained `passenger_count` (1–6, default 1), `has_luggage`, and nullable `pickup_lat/lng`/`dropoff_lat/lng` (populated once the map picker below exists). `Customer.tsx`'s `estimateFare` now takes these and adds a surcharge; selecting >2 passengers or luggage auto-switches ride mode out of "Cheap" (a moto can't carry it).

**Blocked / not yet built — Google Maps picker**: user wants a real interactive Google Maps click-to-pin + satellite-view location picker (confirmed: Google Maps JS API, not the free Leaflet alternative), **augmenting, not replacing** the existing free-text pickup/dropoff inputs. Needs `VITE_GOOGLE_MAPS_API_KEY` (user is setting up a Google Cloud project + billing) — not yet provided. When it arrives: `@googlemaps/js-api-loader` + `@types/google.maps`, new `src/components/RidePickerMap.tsx`, evolve `MapModal.tsx` to render a real pinned map when lat/lng exist (falls back to today's iframe-by-name embed otherwise — that embed is why "Akwa central" once resolved to a random rural area), and replace `AdminLiveMap.tsx`'s placeholder. Full plan with file-level detail: see the plan captured in this session (search chat history for "Delivery Trust Chain, Order Fulfillment & Ride Capacity" if resuming this work) — dead `src/pages/Driver/MapSimulation.tsx` should be deleted as part of that pass (confirmed unused).

## Wallet ledger & enforced account blocking (added 2026-07-25)

Two things were flagged as broken and turned out to be worse than cosmetic gaps:

**Wallet was decorative** — `profiles.wallet_balance` was never written to anywhere; "wallet" as a checkout payment method did nothing. Fixed with a proper ledger: **[supabase/wallet-ledger-migration.sql](supabase/wallet-ledger-migration.sql)** adds an append-only `wallet_transactions` table (`type`, signed `amount`, denormalized `balance_after`, `reference_id`, `created_by`) and `wallet_adjust(profile_id, amount, type, reference_id, note)`, a `security definer` RPC that is the *only* way `wallet_balance` can move — it locks the row, rejects a debit that would go negative, inserts the ledger row, updates the cached balance. Authorization is inside the function: admin can adjust anyone for any reason (this is also the manual top-up path — no MTN MoMo/Orange Money gateway integrated yet, so support/admin credits a wallet after receiving an offline payment, logged via this same RPC); a non-admin may only debit their *own* wallet with `type='order_payment'`. `shops.service.ts`'s `createOrder` calls it **before** inserting the order when `paymentMethod==='wallet'` — fails fast with nothing created if the balance can't cover it, rather than creating an order and rolling it back. Customer wallet tab ([Customer.tsx](src/pages/Customer/Customer.tsx)) has a real transaction history now; "+ Top Up" opens the support chat pre-filled via a new `initialDraft` prop on `ChatModal`/`ChatPanel` (bridge until a real payment gateway exists — same shape of blocker as the Google Maps key). Admin gets a credit/debit form + history on the customer detail drawer (`AdminUsers.tsx`).

**Suspension didn't suspend** — admin's "Suspend" only flipped `profiles.status`/`shops.status`; nothing else ever read it. A suspended customer could keep booking; a suspended driver who was still `drivers.approved=true` could keep claiming work; shop suspension had only a client-side screen, bypassable via direct API. Fixed in **[supabase/account-status-enforcement-migration.sql](supabase/account-status-enforcement-migration.sql)**: new `public.is_active()` helper (mirrors `public.is_admin()`), added to the rides/orders customer-creates policies and the `rls-fixes.sql` driver-claim policies, plus a `shops.status <> 'suspended'` check on the shop-owner product-management policy. Client-side: new **[src/components/SuspendedGate.tsx](src/components/SuspendedGate.tsx)** (shows the latest `violations.reason`, a support-chat button, logout) wired into `Customer.tsx`/`Driver.tsx` the same way `ShopOwner.tsx` already gated on shop status. Admin's customer/driver detail drawers now also show violation history (previously invisible even though `suspendProfile`/`rejectDriver` already logged it).

**Found and fixed a critical, pre-existing privilege-escalation hole while building this** (not introduced by this work, but this session is what surfaced and closed it): `"Own profile update"` and `"Driver updates own record"` (`schema.sql`) are plain `using (auth.uid() = id)` UPDATE policies with **no column restriction** — RLS is row-level, not column-level. Confirmed live against production: a customer could `PATCH` their own `profiles.role` to `'admin'`, inflate their own `wallet_balance` to anything, and a brand-new unapproved driver could `PATCH` `drivers.approved=true` themselves, completely bypassing document review. A shop owner could also self-`suspend`/self-`unsuspend` their own shop via the same shape of gap. **[supabase/profiles-column-lockdown-migration.sql](supabase/profiles-column-lockdown-migration.sql)** fixes it with two different mechanisms depending on the column: `wallet_balance` gets a flat column `REVOKE` from `authenticated` with zero exceptions, even for admin (admin adjustments must go through `wallet_adjust` too, for the audit trail) — this works only because column grants can't distinguish "admin" from "regular user" (both are the same Postgres role here; MotoRush's admin concept is a `profiles.role` flag, not a DB role). `role`/`status`/`drivers.approved`/`approved_at`/`shops.status` instead get a `BEFORE UPDATE` trigger checking `public.is_admin()` (with an `auth.uid() is null` escape hatch for trusted backend/migration contexts) — a trigger, not a column grant, because admin's existing suspend/approve code paths run through their own authenticated client session and still need direct write access to those columns. **If a similar "self-editable row, sensitive column" pattern shows up on a future table, check for this exact gap before shipping** — a blanket `using (auth.uid() = id)` policy with no `with check` column restriction is silently a full-row write, not just the fields the UI exposes.

Live-tested end-to-end against production (wallet debit/credit/overdraft/cross-account-block, suspended customer/driver/shop-owner write attempts, self-escalation/self-unsuspend re-attempts post-fix, legitimate admin/self-service paths still working) — see git log around this date for the exact test scripts if re-verifying.

## Known operational issue (resolved 2026-07-25)

The Supabase project went `INACTIVE` (free-tier auto-pause) — its subdomain stopped resolving in DNS entirely, so **every** login/signup call failed outright. This looked like a code bug but wasn't. Fixed by calling the Supabase Management API to restore it:

```
POST https://api.supabase.com/v1/projects/ugyezqqxxrmnrgvsxjqn/restore
Authorization: Bearer $SUPABASE_ACCESS_TOKEN
```

(Takes 1–3 min to go `COMING_UP` → `RESTORING` → `ACTIVE_HEALTHY`.) **If login ever totally breaks again with an unreachable-looking Supabase URL, check this first** — dashboard: `supabase.com/dashboard/project/ugyezqqxxrmnrgvsxjqn`. Consider upgrading off the free tier if this recurs and matters.

Applying raw SQL migrations against the live project (no local Supabase CLI/psql set up in this repo) is done via the Management API's query endpoint:

```
POST https://api.supabase.com/v1/projects/ugyezqqxxrmnrgvsxjqn/database/query
Authorization: Bearer $SUPABASE_ACCESS_TOKEN
Body: {"query": "<sql>"}
```

## Test accounts

Login credentials for all roles (real admin + fake customer/driver/shop test accounts) are in **`test-credentials.xlsx`** in the project root — gitignored, not committed. Regenerate/update it directly rather than asking the user to hunt for old passwords.

## Conventions

- Styling: CSS custom properties in [src/styles/tokens.css](src/styles/tokens.css), shared component classes (`.btn`, `.card`, `.input-field`, `.badge`, auth-* classes) in [src/styles/components.css](src/styles/components.css) and [Login.css](src/pages/Login/Login.css) — reuse these rather than inventing new ones per page.
- Reusable UI bits: [src/components/ui/](src/components/ui/) — `Spinner`, `Avatar`, `Badge`/`StatusBadge`, `EmptyState`, etc.
- DB row types are snake_case (`ProfileRow`, `ShopRow`, ...) in [src/types/database.types.ts](src/types/database.types.ts); app-facing types are camelCase, converted via `mapProfile`/`mapShop`/etc. Follow this split for any new table.
- No `tsc` gate in the build script (`vite build` only) — run `npx tsc --noEmit` manually to catch type errors before considering a change done.
