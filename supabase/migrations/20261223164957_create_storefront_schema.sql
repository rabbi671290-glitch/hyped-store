/*
# Hyped! storefront schema

1. New Tables
- `settings` — single-row store configuration (site name, hero copy, accent color,
  currency, contact info, admin credentials). `id` is always 1.
- `products` — catalogue items. `id` is a slug text key (e.g. `void-heavyweight-tee`),
  `images` / `sizes` / `details` are JSON arrays, `stock` decrements as orders arrive.
- `orders` — customer orders with customer info, denormalised item snapshots,
  computed subtotal/shipping/total and a workflow `status`.
- `subscribers` — newsletter email signups (unique email).

2. Security
- RLS enabled on every table.
- The storefront is a public, no-sign-in app: the catalogue, hero settings and
  order placement must work for anonymous visitors, so public tables use
  `TO anon, authenticated` policies:
  - settings + products: public read, no public writes.
  - orders: public INSERT only (customers place orders), no reads.
  - subscribers: public INSERT only (newsletter signup), no reads.
- Admin-facing reads/writes (orders list, subscriber list, product CRUD,
  settings CRUD) go through a server function that uses the service role and
  authenticates the admin with a password check in its own code, so no public
  UPDATE/DELETE/SELECT policies exist on those tables.
- Grants: SELECT on settings/products, INSERT on orders/subscribers for
  `anon, authenticated`; full CRUD for `service_role` (bypasses RLS but not
  grants) so the server function can manage everything.

3. Notes
- No auth.users references; the app has its own single-admin credential pair
  stored in `settings` (scrypt-style hash), checked server-side only.
- Order numbers are generated in the server function from existing rows.
*/

CREATE TABLE IF NOT EXISTS settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  site_name text NOT NULL DEFAULT 'Hyped!',
  tagline text NOT NULL DEFAULT '',
  announcement text NOT NULL DEFAULT '',
  hero_eyebrow text NOT NULL DEFAULT '',
  hero_title text NOT NULL DEFAULT '',
  hero_description text NOT NULL DEFAULT '',
  hero_note text NOT NULL DEFAULT '',
  hero_footer_note text NOT NULL DEFAULT '',
  hero_image text NOT NULL DEFAULT '/images/hero.jpg',
  currency_symbol text NOT NULL DEFAULT '$',
  accent text NOT NULL DEFAULT '#f4581f',
  email text NOT NULL DEFAULT '',
  instagram text NOT NULL DEFAULT '',
  footer_text text NOT NULL DEFAULT '',
  admin_username text NOT NULL DEFAULT 'admin',
  admin_password jsonb NOT NULL DEFAULT '{"salt": "", "hash": ""}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
  id text PRIMARY KEY,
  name text NOT NULL,
  subtitle text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'unisex',
  price numeric(12,2) NOT NULL DEFAULT 0,
  compare_at_price numeric(12,2) NOT NULL DEFAULT 0,
  badge text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  details jsonb NOT NULL DEFAULT '[]'::jsonb,
  sizes jsonb NOT NULL DEFAULT '[]'::jsonb,
  images jsonb NOT NULL DEFAULT '[]'::jsonb,
  featured boolean NOT NULL DEFAULT false,
  stock integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number text NOT NULL UNIQUE,
  customer jsonb NOT NULL DEFAULT '{}'::jsonb,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  subtotal numeric(12,2) NOT NULL DEFAULT 0,
  shipping numeric(12,2) NOT NULL DEFAULT 0,
  total numeric(12,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subscribers (
  email text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscribers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_settings" ON settings;
CREATE POLICY "public_read_settings" ON settings
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_products" ON products;
CREATE POLICY "public_read_products" ON products
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_insert_orders" ON orders;
CREATE POLICY "public_insert_orders" ON orders
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public_insert_subscribers" ON subscribers;
CREATE POLICY "public_insert_subscribers" ON subscribers
FOR INSERT TO anon, authenticated WITH CHECK (true);

GRANT SELECT ON settings, products TO anon, authenticated;
GRANT INSERT ON orders TO anon, authenticated;
GRANT INSERT (email) ON subscribers TO anon, authenticated;
GRANT ALL ON settings, products, orders, subscribers TO service_role;