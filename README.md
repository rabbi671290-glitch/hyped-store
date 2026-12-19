# Hyped! — streetwear storefront + admin workspace

A complete, self-contained streetwear shop inspired by the supplied "Hyped!" design.
It ships with a polished storefront, a separate admin workspace, a small JSON-file
database and zero native dependencies — so it runs anywhere Node.js runs.

![stack](https://img.shields.io/badge/React_19-Vite-111111) ![server](https://img.shields.io/badge/Express_5-Node_20%2B-111111)

## What's inside

**Storefront**

- Dark editorial hero with announcement strip, glass navigation pill, newsletter form,
  featured-product card (size chips + add to cart) and a vertical thumbnail rail.
- Home page with new arrivals, category rails, studio section and footer.
- Store listing with category filters, sorting, search and responsive product grid.
- Product pages with image gallery, size/qty picker, stock state, highlights and related items.
- Slide-over bag with quantity controls, free-shipping progress and checkout link.
- Search modal (keyboard friendly), mobile menu, toast notifications.
- Checkout with client + server validation, stock checks, `HP-####` order numbers and
  free shipping over $150 (flat $12 below that).
- Cart persists in `localStorage` and reconciles itself with the live catalogue.

**Admin workspace** (`/admin`)

- Cookie-based login (scrypt-hashed password, HMAC-signed HttpOnly session, rate limiting).
- Dashboard: revenue, orders, products, subscribers, low-stock list, recent orders,
  top products and status breakdown.
- Products: search/filter, feature-on-homepage toggle, edit, delete, add.
- Product editor: pricing, compare-at price, stock, sizes, highlights, badge, images
  (upload with automatic browser-side compression or paste a URL), cover selection,
  live card preview and a "view live" link.
- Orders: search, status filters, expandable details and status updates that persist.
- Subscribers: newsletter list, CSV export and delete with confirmation.
- Settings: site name, tagline, announcement, accent colour, currency symbol, hero copy
  and image, contact details, footer copy, admin username and password — all applied
  to the storefront immediately after saving.
- Custom confirm dialogs and toasts (no native `alert`/`confirm`).

**Backend**

- Express 5 API with JSON file persistence (`data/db.json`, atomic writes).
- Uploaded images stored under `public/uploads/` (JPG/PNG/WebP, magic-byte checked, 8 MB cap).
- Public API: `/api/bootstrap`, `/api/newsletter`, `/api/orders`, `/api/health`.
- Auth API: `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`.
- Admin API under `/api/admin/*` for stats, products, orders, subscribers, settings,
  password and uploads.
- Serves the built SPA from `dist/` with history fallback in production.

## Quick start

Requires **Node.js 20+**.

```bash
npm install
npm run build      # type-check + build the storefront into dist/
npm start          # Express serves the API and the built storefront
# → http://localhost:3001
```

For development with hot reload (API on :3001, Vite on :5173 with a proxy):

```bash
npm run dev
# → http://localhost:5173
```

The first start seeds `data/db.json` with nine demo products, four sample orders and
three newsletter subscribers, so the storefront and dashboard look alive immediately.

### Admin login

```
URL:      /admin/login
Username: admin
Password: admin123
```

> **Change the password after your first sign-in** from *Settings → Change password*.
> The login screen stops showing the starter credentials as soon as the password or
> username changes.

### Reset the demo data

```bash
npm run seed
```

This overwrites `data/db.json` with the original seed (products, orders, subscribers,
settings and the default `admin` / `admin123` login). Uploaded files in
`public/uploads/` are left alone.

## Configuration

Copy `.env.example` to `.env` if you like, or set the variables in your host:

| Variable         | Default   | Purpose                                                        |
| ---------------- | --------- | -------------------------------------------------------------- |
| `PORT`           | `3001`    | HTTP port for the Express server                               |
| `COOKIE_SECURE`  | `false`   | Set to `true` behind HTTPS so the session cookie is `Secure`   |
| `SESSION_SECRET` | generated | HMAC secret for session cookies; generated into `data/.secret` |

## Persistence & deployment

The app is intentionally simple to host: one Node process, one port.

- **Persistent disk:** mount a volume for `data/` (database + session secret) and
  `public/uploads/` (uploaded images). Without a volume, both reset when the
  container/instance is replaced.
- **Build once, run anywhere:** `npm ci && npm run build`, then `npm start` with
  `NODE_ENV=production`. The server automatically serves `dist/`.
- **HTTPS:** put it behind a reverse proxy or platform load balancer and set
  `COOKIE_SECURE=true`.
- **Docker:** a multi-stage `Dockerfile` is included.

```bash
docker build -t hyped-store .
docker run -p 3001:3001 -v hyped-data:/app/data -v hyped-uploads:/app/public/uploads hyped-store
```

Compatible with Render, Railway, Fly.io, a VPS + Docker, or any Node host. No database
server, no native modules, no build-time API keys.

## Project structure

```
server/
  index.js        Express API, auth, uploads, static SPA serving
  db.js           seed data, JSON persistence, scrypt helpers, seed CLI
src/
  components/     Header, Footer, ProductCard, CartDrawer, SearchModal, admin widgets
  lib/            API client, shop context, formatting, types, image compression
  pages/          Home, Store, Product, Checkout, NotFound
  pages/admin/    Login, layout, overview, products, editor, orders, subscribers, settings
  styles/         base + storefront + admin CSS (imported from index.css)
public/
  images/         seeded product photography
  uploads/        runtime uploads (git-ignored, folder kept)
data/             runtime JSON database (git-ignored, created on first start)
```

## Notes

- No payment gateway is connected by design: checkout records the order and the store
  confirms it by phone. Card details are never collected.
- Orders keep a snapshot of product names, images and prices, so editing or deleting a
  product never rewrites order history.
- The demo images are bundled locally, so the storefront works fully offline after
  install (only the Google Fonts link needs the network; system fonts are the fallback).
