-- =============================================
-- MotoRush — Ride capacity + coordinates
-- Lat/lng are nullable (historical rows, and a fallback if the map isn't
-- wired up yet — VITE_GOOGLE_MAPS_API_KEY is still pending). Passenger
-- count and luggage are collectible from the form regardless of map status.
-- =============================================

alter table public.rides
  add column if not exists pickup_lat numeric,
  add column if not exists pickup_lng numeric,
  add column if not exists dropoff_lat numeric,
  add column if not exists dropoff_lng numeric,
  add column if not exists passenger_count integer not null default 1 check (passenger_count between 1 and 6),
  add column if not exists has_luggage boolean not null default false;
