# MotoRush — Moto-Taxi & Shop Delivery Super-App (Cameroon)

> **"Ride-sharing for parcels"** — a customer orders from an affiliated shop, and a moto-taxi driver already going in that direction picks it up on the way. The customer pays less. The driver earns more. The shop sells more.

---

## 🔑 Test Accounts (live on Supabase — real auth, no mock data)

> Backend is fully wired to a hosted Supabase project. These are **real accounts** — sign in at the app and data persists.

| Role | Login | Email | Password |
|------|-------|-------|----------|
| **Admin** | Admin portal (`/admin`) | `admin@motorush.cm` | `Admin@12345` |
| **Customer 1** (student, 10 000 CFA wallet) | Customer login | `customer1@motorush.cm` | `Customer@123` |
| **Customer 2** (worker, 8 000 CFA wallet) | Customer login | `customer2@motorush.cm` | `Customer@123` |
| **Driver 1** (approved · Zone 1 Douala) | Driver login | `driver1@motorush.cm` | `Driver@123` |
| **Driver 2** (approved · Zone 2 Akwa) | Driver login | `driver2@motorush.cm` | `Driver@123` |

- The **admin** account is the maintained admin — it logs in through the admin portal and has full console access.
- Both **drivers are pre-approved**, so they can go online and receive real ride offers immediately.
- New sign-ups still work normally; drivers created via sign-up stay **pending** until an admin approves them under **Driver Docs**.

> ⚠️ These are shared test credentials — rotate the passwords (Supabase → Authentication) before any public/production use.

---

## 💬 Messaging (real-time, via Supabase)

Two chat channels, both live with Supabase Realtime:

| Channel | Who | Where |
|---------|-----|-------|
| **Support** | Customer/Driver ↔ **Admin** | Customer profile drawer → "Message Support"; Admin → **Messages** tab |
| **Ride chat** | Customer ↔ **the driver who accepted their ride** | Customer active-ride card → "Message driver"; Driver active job → "Message client" |

- A **ride conversation** is created automatically the first time either side opens the chat for that ride (keyed by `ride_id`).
- A **support conversation** is one-per-user; the admin sees every support thread in the Messages tab and can reply.
- Messages stream in real time (no refresh). Tables: `conversations`, `messages` (+ RLS so only participants/admins can read a thread).

Admins can also broadcast announcements (**Notifications** tab → `notifications` table).

---

## The Idea

In cities like **Douala and Yaoundé**, moto-taxis are the main way people move. Every day thousands of trips happen — and most drivers only earn from the single passenger they carry.

MotoRush adds a second layer:

| Who | What they do | Why they benefit |
|-----|-------------|-----------------|
| **Customer** | Orders from an affiliated shop via the web app | Pays less than traditional delivery — driver is already passing |
| **Driver** | Picks up the parcel on their normal route | Earns extra income with no detour |
| **Shop** | Lists products in the app | Gets more orders + delivery handled for them |
| **Platform** | Matches parcels to passing drivers | Takes a commission per delivery |

The key insight: **the detour is zero or near-zero**, so the delivery cost can be a fraction of traditional courier services.

---

## How It Works (User Flow)

```
Customer → Browses affiliated shops → Adds items to cart → Places order
         ↓
Admin/Platform → Order visible to drivers going in that direction
         ↓
Driver (on a normal trip) → Sees parcel offer → Accepts → Picks up from shop → Delivers on the way
         ↓
Customer → Receives parcel → Pays (cash or wallet)
```

**For rides** (the classic moto-taxi booking):
```
Customer → Requests ride (Normal or Cheap/queue) → Driver assigned → Ride completed
```

---

## Platform Strategy

| Phase | Platform | Who uses it | Status |
|-------|----------|------------|--------|
| **Phase 1** | Web app (responsive / PWA) | Customers + Admin | **In development** |
| **Phase 2** | Android native app | Drivers | Planned |
| **Phase 3** | iOS app | Drivers (if needed) | Later |

**Why web first:**
- Fastest and cheapest to build and iterate
- Works on any device — no app store install needed
- Customers and admin can use it from any browser
- PWA can later add GPS, push notifications, and offline support

**Why Android second (not iOS):**
- Most moto-taxi drivers in Cameroon use Android phones
- Lower development cost than iOS
- React Native or Flutter gives one codebase for both platforms later

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + TypeScript |
| Build tool | Vite |
| Routing | Custom client-side router (no react-router) |
| State management | React Context API + localStorage |
| Backend | Supabase (PostgreSQL + Auth + Realtime + Storage) |
| Styling | Plain CSS (component-scoped) |
| Currency | CFA (West African Franc) |
| Language | TypeScript throughout |

---

## What Is Already Built

### Customer Portal (`/customer`)
- Zone selector (Zone 1-4, Douala)
- Normal ride booking + Cheap ride (joins queue for passing driver)
- Full ride status flow: idle → searching → assigned → driver on way → arrived → completed
- Wallet balance display
- Profile types: Regular / Student (15% discount) / Worker (10% discount)
- Entry point to shop ordering

### Driver Dashboard (`/driver`)
- Online / Offline toggle
- Live incoming offer feed (ride, cheap ride, parcel delivery)
- Offer types with different fares (parcel = highest extra income)
- Job status flow: assigned → on way → arrived → started → completed / cancelled
- 90-second no-show countdown at pickup (then auto-cancel)
- Daily / weekly / monthly earnings display

### Shop Marketplace (`/customer/shops`)
- Browse affiliated shops with category filters + search
- Product cards with quantity control
- Add to cart + checkout
- Delivery fee: 500 CFA flat
- Auto-discount: 5% on orders over 10,000 CFA
- Payment: Wallet (in-app) or Cash on Delivery

### Admin Control Panel (`/admin`)
- **Overview:** KPIs (rides, revenue, active drivers/users), live ops tiles, alerts
- **Users:** Customer / Driver / Shop management — suspend, approve, reject, view violations
- **Rides:** Live ride and order tracking, driver reassignment
- **Pricing:** Fare rules editor (base fare, per-km, per-minute, discount %), promotions manager
- **Finance:** Revenue reports, driver earnings table, CSV export

---

## Project Structure

```
src/
├── lib/
│   └── supabase.ts          # Supabase client (reads from .env)
├── models/
│   ├── driverModel.ts       # Offer and Job classes + state
│   └── rideStateMachine.ts  # Ride state transition rules
├── services/                # Future Supabase DB calls (one file per domain)
│   ├── auth.service.ts
│   ├── rides.service.ts
│   ├── drivers.service.ts
│   ├── shops.service.ts
│   └── admin.service.ts
├── data/
│   └── shopsData.ts         # Mock shop/product data (replace with services)
├── contexts/
│   ├── ProfileContext.tsx   # Customer/Driver profile state
│   ├── AdminAuthContext.tsx # Admin auth state
│   └── ShopsContext.tsx     # Cart state
├── components/
│   ├── MapModal.tsx         # Reusable map preview modal
│   └── driver/
│       ├── OfferCard.tsx
│       ├── ActiveJobCard.tsx
│       └── EarningsStrip.tsx
└── pages/
    ├── Login/               # Unified login + signup flow
    ├── Customer/            # Customer ride booking dashboard
    ├── Driver/              # Driver offer feed + job management
    ├── Admin/               # Full admin control panel (flat, no sub-folder)
    └── Shops/               # 3-page shop flow: list → detail → cart
```

---

## Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Set up environment variables
cp .env.example .env
# Then fill in your Supabase URL and keys in .env

# 3. Start dev server
npm run dev
```

App runs at `http://localhost:5173`

**Test logins:** use the real accounts in the [Test Accounts](#-test-accounts-live-on-supabase--real-auth-no-mock-data) section above, or sign up a fresh customer/driver.

---

## Status (current)

Auth, database, and real-time are **wired to a live Supabase project** — no mock data in the app.

| Feature | Status |
|---------|--------|
| Authentication | ✅ Real Supabase Auth (email + password) |
| Database | ✅ Live Postgres — 13 tables, RLS enabled |
| Profiles | ✅ Auto-created on signup via DB trigger |
| Driver approval | ✅ Admin approves under Driver Docs |
| Ride flow | ✅ Real rides; drivers claim from a live feed |
| Shop orders | ✅ Real orders + order_items |
| Messaging | ✅ Real-time chat (support + ride) via Supabase Realtime |
| Notifications | ✅ Admin broadcasts persisted to `notifications` |
| Real-time sync | ✅ Enabled on rides, orders, drivers, messages |
| Admin | ✅ Real admin account + role check (no hardcoded login) |
| GPS / Map | ⏳ Google Maps iframe preview (live tracking = Phase 2) |
| Payments | ⏳ Wallet/cash UI; MoMo gateway not yet integrated |

---

## Roadmap

### Phase 1 — Web MVP Completion
- [x] Wire Supabase Auth (customer + driver signup/login)
- [x] Replace mock data with real Supabase DB queries (`src/services/`)
- [x] Real-time ride matching via Supabase Realtime
- [x] Real admin account + role-based access (no hardcoded login)
- [x] In-app messaging (customer↔admin support, customer↔driver ride chat)
- [x] Admin notifications/broadcasts
- [ ] Driver document upload (Supabase Storage — license, ID)
- [ ] MTN MoMo / Orange Money Cameroon integration
- [ ] SMS / push notifications for ride status changes

### Phase 1 — Validate & Polish
- [ ] Real GPS tracking (Google Maps or Mapbox)
- [ ] Route optimization — max detour % for parcel matching
- [ ] Shop self-service portal (catalog management)
- [ ] Customer ↔ Driver ratings and reviews
- [ ] Referral and promo code system
- [ ] Customer wallet top-up (Mobile Money → in-app wallet)
- [ ] Responsive/PWA improvements for mobile browsers

### Phase 2 — Android App (Drivers)
- [ ] Native Android app (React Native or Flutter)
- [ ] Background GPS for live driver location
- [ ] Offline job acceptance and sync
- [ ] Camera for proof of delivery
- [ ] QR/barcode scanning for parcel handoff confirmation

### Phase 3 — Scale
- [ ] iOS app (if driver demographics require it)
- [ ] Multi-city expansion (Yaoundé, Bafoussam)
- [ ] API for third-party shop integrations
- [ ] Advanced analytics dashboard

---

## Infrastructure Plan

**Provider:** DigitalOcean — FRA1 region (Frankfurt)
- Best latency to Cameroon (~120–180ms to Douala/Yaoundé)
- Supabase handles DB, Auth, Realtime, and Storage separately

| Phase | Setup | Cost (yearly plan) |
|-------|-------|-------------------|
| Phase 1 (< 10K users) | 2 Droplets + Managed PostgreSQL + Redis | ~$35/month |
| Phase 2 (50K users) | App Platform + PostgreSQL Business + Redis Premium | ~$520/month |

Deployment: `git push` → App Platform auto-builds → live in ~3 minutes.

---

## Business Notes

- **Target market:** Douala first, then Yaoundé and other Cameroon cities
- **Currency:** CFA (West African Franc)
- **Payment priority:** Cash on delivery first → Mobile Money (MTN MoMo, Orange Money) → in-app wallet
- **Driver type:** Independent moto-taxi operators, not employed staff
- **Shop type:** Affiliated partner shops with their own catalog in the app
- **Pricing model:** Platform commission per delivery + per ride
- **Fare structure:** Base fare (500 CFA) + per-km + per-minute + profile discounts (student 15%, worker 10%)
