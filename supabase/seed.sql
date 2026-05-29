-- =============================================
-- MotoRush Seed Data
-- Run AFTER schema.sql in Supabase SQL Editor
-- =============================================

-- =============================================
-- SHOPS
-- =============================================
insert into public.shops (id, name, category, logo, zone, distance, status, closing_time, rating) values
  ('11111111-0000-0000-0000-000000000001', 'Fresh Market',  'Groceries',   '🛒', 'Zone 1', '0.5 km', 'open',   '22:00', 4.5),
  ('11111111-0000-0000-0000-000000000002', 'Pharma Care',   'Pharmacy',    '💊', 'Zone 1', '0.8 km', 'open',   '20:00', 4.8),
  ('11111111-0000-0000-0000-000000000003', 'Food Hub',      'Food',        '🍕', 'Zone 1', '1.2 km', 'open',   '23:00', 4.3),
  ('11111111-0000-0000-0000-000000000004', 'Office Pro',    'Stationery',  '📝', 'Zone 1', '0.3 km', 'open',   '18:00', 4.2),
  ('11111111-0000-0000-0000-000000000005', 'Tech Store',    'Electronics', '🔌', 'Zone 2', '2.0 km', 'closed', '17:00', 4.6)
on conflict (id) do nothing;

-- =============================================
-- PRODUCTS — Fresh Market
-- =============================================
insert into public.products (shop_id, name, price, category, image, description) values
  ('11111111-0000-0000-0000-000000000001', 'Rice (2kg)',      3500, 'Staples',    '🍚', 'Premium long-grain rice'),
  ('11111111-0000-0000-0000-000000000001', 'Oil (1L)',        2800, 'Cooking',    '🫒', null),
  ('11111111-0000-0000-0000-000000000001', 'Sugar (1kg)',     2200, 'Staples',    '🍯', null),
  ('11111111-0000-0000-0000-000000000001', 'Flour (2kg)',     1800, 'Staples',    '🌾', null),
  ('11111111-0000-0000-0000-000000000001', 'Eggs (12pcs)',    3200, 'Dairy',      '🥚', null),
  ('11111111-0000-0000-0000-000000000001', 'Milk (1L)',       1500, 'Dairy',      '🥛', null),
  ('11111111-0000-0000-0000-000000000001', 'Tomatoes (3kg)',  2500, 'Vegetables', '🍅', null),
  ('11111111-0000-0000-0000-000000000001', 'Onions (2kg)',    1800, 'Vegetables', '🧅', null);

-- =============================================
-- PRODUCTS — Pharma Care
-- =============================================
insert into public.products (shop_id, name, price, category, image) values
  ('11111111-0000-0000-0000-000000000002', 'Paracetamol 500mg',    1200, 'Pain Relief',  '💊'),
  ('11111111-0000-0000-0000-000000000002', 'Cough Syrup (200ml)',  2500, 'Cough',        '🧴'),
  ('11111111-0000-0000-0000-000000000002', 'Antiseptic (500ml)',   1800, 'First Aid',    '🧴'),
  ('11111111-0000-0000-0000-000000000002', 'Vitamins (30 tabs)',   4500, 'Supplements',  '💊');

-- =============================================
-- PRODUCTS — Food Hub
-- =============================================
insert into public.products (shop_id, name, price, category, image) values
  ('11111111-0000-0000-0000-000000000003', 'Chicken Sandwich',     4500, 'Sandwiches', '🥪'),
  ('11111111-0000-0000-0000-000000000003', 'Fries (Large)',         2000, 'Snacks',     '🍟'),
  ('11111111-0000-0000-0000-000000000003', 'Coca Cola (330ml)',     1500, 'Drinks',     '🥤'),
  ('11111111-0000-0000-0000-000000000003', 'Beef Burger',           5500, 'Burgers',    '🍔'),
  ('11111111-0000-0000-0000-000000000003', 'Spicy Wings (6pcs)',    6000, 'Main',       '🍗');

-- =============================================
-- PRODUCTS — Office Pro
-- =============================================
insert into public.products (shop_id, name, price, category, image) values
  ('11111111-0000-0000-0000-000000000004', 'A4 Paper (500 sheets)', 3500, 'Paper',   '📄'),
  ('11111111-0000-0000-0000-000000000004', 'Pen Set (12 colors)',   2200, 'Writing', '✏️'),
  ('11111111-0000-0000-0000-000000000004', 'Notebook (100 pages)', 1800, 'Books',   '📓'),
  ('11111111-0000-0000-0000-000000000004', 'Stapler',              2500, 'Office',  '📎');

-- =============================================
-- PRODUCTS — Tech Store
-- =============================================
insert into public.products (shop_id, name, price, category, image) values
  ('11111111-0000-0000-0000-000000000005', 'Phone Charger',          3500, 'Charging',   '🔌'),
  ('11111111-0000-0000-0000-000000000005', 'USB Cable',              1500, 'Cables',     '🔌'),
  ('11111111-0000-0000-0000-000000000005', 'Power Bank (10000mAh)', 8500, 'Power',      '🔋'),
  ('11111111-0000-0000-0000-000000000005', 'Screen Protector',      2000, 'Protection', '🛡️');

-- =============================================
-- FARE RULES (ensure defaults exist)
-- =============================================
insert into public.fare_rules (id, base_fare, per_km, per_minute, student_discount, worker_discount,
  grace_period, no_show_penalty, max_detour_pct)
values (1, 500, 50, 10, 15, 10, 5, 1000, 10)
on conflict (id) do nothing;

-- =============================================
-- SAMPLE PROMOTIONS
-- =============================================
insert into public.promotions (name, description, discount, applicable_to, active) values
  ('Student 15% Off',    'Special discount for students',      15, '{"student"}',         true),
  ('Worker Morning Pass','Cheap rides in morning hours',       20, '{"worker"}',          true),
  ('New User Bonus',     '10% off your first 3 rides',        10, '{"regular","student","worker"}', false);
