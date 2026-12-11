-- Tasty Treats - Mythri's Home Kitchen
-- Migration 004: Initial Business Settings & Exact 25-Product Seed Data

-- ---------------------------------------------------------------------------
-- 1. Business Settings (Singleton)
-- ---------------------------------------------------------------------------
INSERT INTO public.business_settings (
  singleton_key,
  business_name,
  tagline,
  location,
  phone,
  instagram_url,
  maps_url,
  logo_url,
  upi_qr_url,
  upi_id,
  delivery_enabled,
  opening_hours,
  pickup_slots
)
VALUES (
  true,
  'Tasty Treats',
  'Mythri''s Home Kitchen',
  'Shivamogga, Karnataka, India',
  '94484 90811',
  'https://www.instagram.com/tasty_treats_shivamogga?jplx=MXhvcHdwaHFtN21rNg==',
  'https://maps.app.goo.gl/ZGcbFYaAg3fXBP2B7?g_st=ic',
  NULL,
  NULL,
  NULL,
  false,
  '{
    "monday":    { "label": "Monday",    "open": "10:00 AM", "close": "6:00 PM", "is_open": true },
    "tuesday":   { "label": "Tuesday",   "open": "10:00 AM", "close": "6:00 PM", "is_open": true },
    "wednesday": { "label": "Wednesday", "open": "10:00 AM", "close": "6:00 PM", "is_open": true },
    "thursday":  { "label": "Thursday",  "open": "10:00 AM", "close": "6:00 PM", "is_open": true },
    "friday":    { "label": "Friday",    "open": "10:00 AM", "close": "6:00 PM", "is_open": true },
    "saturday":  { "label": "Saturday",  "open": "10:00 AM", "close": "6:00 PM", "is_open": true },
    "sunday":    { "label": "Sunday",    "open": "10:00 AM", "close": "6:00 PM", "is_open": true }
  }'::jsonb,
  '[]'::jsonb
)
ON CONFLICT (singleton_key) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 2. Categories (7 categories)
-- ---------------------------------------------------------------------------
INSERT INTO public.categories (name, slug, display_order, is_active)
VALUES
  ('Tiramisu', 'tiramisu', 1, true),
  ('Bakery Specials', 'bakery-specials', 2, true),
  ('Korean Buns & Berliners', 'korean-buns-berliners', 3, true),
  ('Cupcakes', 'cupcakes', 4, true),
  ('Brownies', 'brownies', 5, true),
  ('Mini Cakes', 'mini-cakes', 6, true),
  ('Plum Cakes', 'plum-cakes', 7, true)
ON CONFLICT (slug) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 3. Products (EXACTLY 25 listings, all image_url = NULL)
-- ---------------------------------------------------------------------------
INSERT INTO public.products (category_id, name, slug, price, image_url, is_available, availability_days, is_featured, display_order)
SELECT c.id, v.name, v.slug, v.price, NULL, true, v.availability_days, v.is_featured, v.display_order
FROM (
  VALUES
    -- Category 1: Tiramisu (3)
    ('tiramisu', 'Classic Tiramisu', 'classic-tiramisu', 160.00, NULL::integer[], true, 1),
    ('tiramisu', 'Berries Blast Tiramisu', 'berries-blast-tiramisu', 180.00, NULL::integer[], false, 2),
    ('tiramisu', 'Lemon Meringue Tiramisu', 'lemon-meringue-tiramisu', 200.00, NULL::integer[], false, 3),

    -- Category 2: Bakery Specials (2) -- Sourdough Bread available Tuesday (2) & Wednesday (3) only
    ('bakery-specials', 'Cinnamon Roll', 'cinnamon-roll', 230.00, NULL::integer[], true, 1),
    ('bakery-specials', 'Sourdough Bread', 'sourdough-bread', 280.00, ARRAY[2, 3], false, 2),

    -- Category 3: Korean Buns & Berliners (4)
    ('korean-buns-berliners', 'Korean Bun', 'korean-bun', 140.00, NULL::integer[], true, 1),
    ('korean-buns-berliners', 'Chocolate Berliner', 'chocolate-berliner', 50.00, NULL::integer[], false, 2),
    ('korean-buns-berliners', 'Lotus Biscoff Berliner', 'lotus-biscoff-berliner', 60.00, NULL::integer[], false, 3),
    ('korean-buns-berliners', 'Blueberry Berliner', 'blueberry-berliner', 45.00, NULL::integer[], false, 4),

    -- Category 4: Cupcakes (5)
    ('cupcakes', 'Nutella Cupcake', 'nutella-cupcake', 50.00, NULL::integer[], true, 1),
    ('cupcakes', 'Death By Chocolate Cupcake', 'death-by-chocolate-cupcake', 50.00, NULL::integer[], false, 2),
    ('cupcakes', 'Lotus Biscoff Cupcake', 'lotus-biscoff-cupcake', 55.00, NULL::integer[], false, 3),
    ('cupcakes', 'Blueberry Cupcake', 'blueberry-cupcake', 45.00, NULL::integer[], false, 4),
    ('cupcakes', 'Butterscotch Cupcake', 'butterscotch-cupcake', 40.00, NULL::integer[], false, 5),

    -- Category 5: Brownies (3)
    ('brownies', 'Double Chocolate Brownie', 'double-chocolate-brownie', 60.00, NULL::integer[], true, 1),
    ('brownies', 'Brownie', 'brownie', 50.00, NULL::integer[], false, 2),
    ('brownies', 'Almond Brownie', 'almond-brownie', 60.00, NULL::integer[], false, 3),

    -- Category 6: Mini Cakes (5)
    ('mini-cakes', 'Death By Chocolate Mini Cake', 'death-by-chocolate-mini-cake', 350.00, NULL::integer[], false, 1),
    ('mini-cakes', 'Butterscotch Mini Cake', 'butterscotch-mini-cake', 250.00, NULL::integer[], false, 2),
    ('mini-cakes', 'Vanilla Mini Cake', 'vanilla-mini-cake', 220.00, NULL::integer[], false, 3),
    ('mini-cakes', 'Lotus Biscoff Mini Cake', 'lotus-biscoff-mini-cake', 380.00, NULL::integer[], true, 4),
    ('mini-cakes', 'Chocolate Truffle Mini Cake', 'chocolate-truffle-mini-cake', 300.00, NULL::integer[], false, 5),

    -- Category 7: Plum Cakes (3)
    ('plum-cakes', 'Plum Cake – 250g', 'plum-cake-250g', 300.00, NULL::integer[], false, 1),
    ('plum-cakes', 'Plum Cake – 500g', 'plum-cake-500g', 600.00, NULL::integer[], false, 2),
    ('plum-cakes', 'Plum Cake – 1kg', 'plum-cake-1kg', 1200.00, NULL::integer[], false, 3)
) AS v(category_slug, name, slug, price, availability_days, is_featured, display_order)
JOIN public.categories c ON c.slug = v.category_slug
ON CONFLICT (slug) DO NOTHING;
