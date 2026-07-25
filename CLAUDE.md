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
