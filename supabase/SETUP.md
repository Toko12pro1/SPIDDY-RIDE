# Supabase Setup Guide

## 1. Create a Supabase project
Go to https://supabase.com → New project → choose a region close to your users.

## 2. Run the schema
In the Supabase Dashboard → SQL Editor → paste the contents of `schema.sql` → Run.

## 3. Run the seed data
In SQL Editor → paste the contents of `seed.sql` → Run.
This populates the 5 starter shops and their products.

## 4. Configure your .env
Copy `.env.example` to `.env` and fill in:

```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
```

Find these in: Supabase Dashboard → Settings → API.

## 5. Create the admin account
In Supabase Dashboard → Authentication → Users → Add user.

Then in SQL Editor run:
```sql
-- Replace the UUID with the user's actual ID from the Auth table
update public.profiles
set role = 'admin', name = 'Admin'
where id = 'paste-user-uuid-here';
```

## 6. Enable Realtime (optional but recommended)
Dashboard → Database → Replication → enable `rides`, `orders`, `drivers` tables.

## 7. Create storage bucket for driver documents
Dashboard → Storage → New bucket → name: `driver-documents` → Public: false.

## 8. Start the dev server
```bash
npm install
npm run dev
```

## Auth flows
| Role | How to sign up |
|------|---------------|
| Customer | Login page → "Sign up as Customer" |
| Driver | Login page → "Sign up as Driver" (account pending until admin approves) |
| Admin | Created manually via Supabase Dashboard + SQL above |
