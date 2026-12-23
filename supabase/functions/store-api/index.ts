import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { createHash, createHmac, randomBytes, timingSafeEqual, scryptSync } from "node:crypto";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const clean = (v: unknown, max = 500): string =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

const round2 = (n: number) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const CATEGORIES = ["men", "women", "unisex"];
const ORDER_STATUSES = ["new", "packed", "shipped", "delivered", "cancelled"];
const IMAGE_PATH_RE = /^(https?:\/\/|\/(?:uploads|images)\/)/i;
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SESSION_TTL = 7 * 24 * 60 * 60 * 1000;

type Json = Record<string, any>;

interface DbRow {
  id: string | number;
  [key: string]: any;
}

function camelProduct(row: DbRow): Json {
  return {
    id: row.id,
    name: row.name,
    subtitle: row.subtitle,
    category: row.category,
    price: Number(row.price),
    compareAtPrice: Number(row.compare_at_price),
    badge: row.badge,
    description: row.description,
    details: row.details ?? [],
    sizes: row.sizes ?? [],
    images: row.images ?? [],
    featured: row.featured,
    stock: row.stock,
    createdAt: row.created_at,
  };
}

function camelOrder(row: DbRow): Json {
  return {
    id: row.id,
    number: row.number,
    customer: row.customer ?? {},
    items: row.items ?? [],
    subtotal: Number(row.subtotal),
    shipping: Number(row.shipping),
    total: Number(row.total),
    status: row.status,
    createdAt: row.created_at,
  };
}

function camelSettings(row: DbRow): Json {
  return {
    siteName: row.site_name,
    tagline: row.tagline,
    announcement: row.announcement,
    heroEyebrow: row.hero_eyebrow,
    heroTitle: row.hero_title,
    heroDescription: row.hero_description,
    heroNote: row.hero_note,
    heroFooterNote: row.hero_footer_note,
    heroImage: row.hero_image,
    currencySymbol: row.currency_symbol,
    accent: row.accent,
    email: row.email,
    instagram: row.instagram,
    footerText: row.footer_text,
    adminUsername: row.admin_username,
  };
}

// --- password hashing (scrypt, same format as the original Node server) ---

function verifyPassword(password: string, record: Json): boolean {
  if (!record?.salt || !record?.hash) return false;
  if (record.scheme === "sha256") {
    // Seeded placeholder hash; accepted once so the admin can sign in and the
    // function then upgrades it to a proper scrypt hash.
    const attempt = createHash("sha256").update(password + record.salt).digest("hex");
    const a = Buffer.from(attempt);
    const b = Buffer.from(record.hash);
    return a.length === b.length && timingSafeEqual(a, b);
  }
  const attempt = scryptSync(password, record.salt, 64);
  const expected = Buffer.from(record.hash, "hex");
  return attempt.length === expected.length && timingSafeEqual(attempt, expected);
}

function hashPassword(password: string): Json {
  const salt = randomBytes(16).toString("hex");
  return { salt, hash: scryptSync(password, salt, 64).toString("hex") };
}

// --- session tokens (HMAC-signed, stateless) ---

function getSecret(): string {
  const secret = Deno.env.get("SESSION_SECRET");
  if (secret) return secret;
  // Derive a stable secret from the service role key when SESSION_SECRET is unset.
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "hyped-dev-secret";
}

function signSession(username: string): string {
  const payload = btoa(JSON.stringify({ sub: username, exp: Date.now() + SESSION_TTL }))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const sig = createHmac("sha256", getSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verifySession(token: string | null): string | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", getSecret()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    if (!data.sub || !data.exp || data.exp < Date.now()) return null;
    return data.sub;
  } catch {
    return null;
  }
}

function sessionCookie(username: string): string {
  const secure = Deno.env.get("COOKIE_SECURE") === "true" ? "; Secure" : "";
  return `hyped_session=${signSession(username)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL / 1000}${secure}`;
}

function clearCookie(): string {
  return "hyped_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0";
}

function getCookie(req: Request, name: string): string | null {
  const header = req.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i === -1) continue;
    if (part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

// --- validation helpers (ported from the original server) ---

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_]+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 56) || "product"
  );
}

function toSingular(name: string): string {
  return name;
}

async function ensureAdminPasswordUpgraded(supabase: any, settings: Json, password: string) {
  const record = settings.admin_password as Json;
  if (record?.scheme === "sha256") {
    await supabase
      .from("settings")
      .update({ admin_password: hashPassword(password), updated_at: new Date().toISOString() })
      .eq("id", 1);
  }
}

async function validateProduct(
  supabase: any,
  input: Json,
  existingId: string | null,
): Promise<{ value?: Json; error?: string }> {
  const errors: string[] = [];
  const name = clean(input?.name, 90);
  if (name.length < 2) errors.push("Product name is required.");

  const price = Number(input?.price);
  if (!Number.isFinite(price) || price < 0 || price > 1_000_000) errors.push("Enter a valid price.");
  const compareRaw = Number(input?.compareAtPrice || 0);
  const compareAtPrice = Number.isFinite(compareRaw) && compareRaw > 0 ? round2(compareRaw) : 0;

  const category = CATEGORIES.includes(input?.category) ? input.category : "unisex";

  let sizes = Array.isArray(input?.sizes) ? input.sizes.map((s: any) => clean(s, 20)).filter(Boolean) : [];
  sizes = [...new Set(sizes)].slice(0, 12);
  if (!sizes.length) errors.push("Add at least one size.");

  let images = Array.isArray(input?.images)
    ? input.images.map((s: any) => clean(s, 600)).filter((s: string) => IMAGE_PATH_RE.test(s))
    : [];
  images = [...new Set(images)].slice(0, 8);
  if (!images.length) errors.push("Add at least one product image.");

  let details = Array.isArray(input?.details)
    ? input.details.map((d: any) => clean(d, 160)).filter(Boolean)
    : [];
  details = details.slice(0, 10);

  const stockRaw = Number(input?.stock);
  const stock = Number.isFinite(stockRaw) ? Math.max(0, Math.min(99_999, Math.floor(stockRaw))) : 0;

  if (errors.length) return { error: errors[0] };

  let id = existingId || slugify(name);
  if (!existingId) {
    const { data: existing } = await supabase.from("products").select("id");
    const ids = new Set((existing ?? []).map((r: DbRow) => r.id));
    let i = 2;
    while (ids.has(id)) id = `${slugify(name)}-${i++}`;
  }

  let createdAt = new Date().toISOString();
  if (existingId) {
    const { data } = await supabase.from("products").select("created_at").eq("id", existingId).maybeSingle();
    if (data?.created_at) createdAt = data.created_at;
  }

  return {
    value: {
      id,
      name,
      subtitle: clean(input?.subtitle, 120),
      category,
      price: round2(price),
      compare_at_price: compareAtPrice,
      badge: clean(input?.badge, 30),
      description: clean(input?.description, 3000),
      details,
      sizes,
      images,
      featured: Boolean(input?.featured),
      stock,
      created_at: createdAt,
    },
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });

  const url = new URL(req.url);
  // Route path after the /store-api function prefix.
  let path = url.pathname.replace(/^.*\/store-api/, "") || "/";
  if (path === "/") path = "/bootstrap";

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } },
    );

    /* ------------------------------ public ----------------------------- */

    if (path === "/bootstrap" && req.method === "GET") {
      const [settingsRes, productsRes] = await Promise.all([
        supabase.from("settings").select("*").eq("id", 1).maybeSingle(),
        supabase.from("products").select("*"),
      ]);
      if (settingsRes.error) throw settingsRes.error;
      if (productsRes.error) throw productsRes.error;
      const s = settingsRes.data;
      const products = (productsRes.data ?? []).sort(
        (a: DbRow, b: DbRow) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
      const record = s?.admin_password as Json;
      const demoLogin = s?.admin_username === "admin" && record?.scheme === "sha256";
      return json({
        settings: { ...camelSettings(s), demoLogin },
        products: products.map(camelProduct),
      });
    }

    if (path === "/newsletter" && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      const email = clean(body?.email, 120).toLowerCase();
      if (!EMAIL_RE.test(email)) return json({ error: "Enter a valid email address." }, 400);
      const { error } = await supabase
        .from("subscribers")
        .upsert({ email }, { onConflict: "email", ignoreDuplicates: true });
      if (error) throw error;
      return json({ ok: true, already: true, message: "You're in. Watch your inbox." }, 201);
    }

    if (path === "/orders" && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      const items = body?.items;
      if (!Array.isArray(items) || items.length === 0) return json({ error: "Your bag is empty." }, 400);
      if (items.length > 40) return json({ error: "Too many items in one order." }, 400);

      const customer = {
        name: clean(body?.customer?.name, 80),
        phone: clean(body?.customer?.phone, 40),
        address: clean(body?.customer?.address, 300),
        note: clean(body?.customer?.note, 300),
      };
      if (!customer.name || !customer.phone || customer.address.length < 8) {
        return json({ error: "Please complete your name, phone number and shipping address." }, 400);
      }

      const merged = new Map<string, { product: Json; size: string; qty: number }>();
      for (const raw of items) {
        const { data: row, error: err } = await supabase
          .from("products")
          .select("*")
          .eq("id", raw?.productId)
          .maybeSingle();
        if (err) throw err;
        if (!row) return json({ error: "A product in your bag is no longer available." }, 400);
        const product = camelProduct(row);
        const qty = Math.floor(Number(raw?.qty));
        if (!Number.isFinite(qty) || qty < 1 || qty > 20) return json({ error: "Invalid quantity." }, 400);
        const size = clean(raw?.size, 20);
        if (!product.sizes.includes(size)) {
          return json({ error: `Please choose a valid size for ${product.name}.` }, 400);
        }
        const key = `${product.id}::${size}`;
        const prev = merged.get(key);
        if (prev) prev.qty = Math.min(20, prev.qty + qty);
        else merged.set(key, { product, size, qty });
      }

      const neededByProduct = new Map<string, number>();
      for (const entry of merged.values()) {
        neededByProduct.set(entry.product.id, (neededByProduct.get(entry.product.id) || 0) + entry.qty);
      }
      for (const [productId, qty] of neededByProduct) {
        const entry = [...merged.values()].find((e) => e.product.id === productId)!.product;
        if (entry.stock < qty) {
          return json({ error: `Only ${entry.stock} left of ${entry.name}. Please adjust your bag.` }, 409);
        }
      }

      const orderItems = [...merged.values()].map(({ product, size, qty }) => ({
        productId: product.id,
        name: product.name,
        image: product.images[0],
        size,
        qty,
        price: product.price,
      }));
      const subtotal = round2(orderItems.reduce((sum, i) => sum + i.price * i.qty, 0));
      const shipping = subtotal >= 150 ? 0 : 12;

      const { data: lastOrders } = await supabase
        .from("orders")
        .select("number")
        .order("created_at", { ascending: false })
        .limit(50);
      const lastNumber = (lastOrders ?? []).reduce((max: number, o: DbRow) => {
        const n = Number(String(o.number).replace(/\D/g, ""));
        return Number.isFinite(n) ? Math.max(max, n) : max;
      }, 1040);

      const order = {
        number: `HP-${lastNumber + 1}`,
        customer,
        items: orderItems,
        subtotal,
        shipping,
        total: round2(subtotal + shipping),
        status: "new",
        created_at: new Date().toISOString(),
      };

      const { data: inserted, error: insertErr } = await supabase
        .from("orders")
        .insert(order)
        .select()
        .single();
      if (insertErr) throw insertErr;

      for (const [productId, qty] of neededByProduct) {
        const { data: row } = await supabase
          .from("products")
          .select("stock")
          .eq("id", productId)
          .maybeSingle();
        if (row) {
          await supabase
            .from("products")
            .update({ stock: Math.max(0, Number(row.stock) - qty) })
            .eq("id", productId);
        }
      }

      return json(
        {
          order: {
            number: inserted.number,
            total: Number(inserted.total),
            subtotal: Number(inserted.subtotal),
            shipping: Number(inserted.shipping),
            status: inserted.status,
            createdAt: inserted.created_at,
          },
        },
        201,
      );
    }

    /* ------------------------------- auth ------------------------------ */

    if (path === "/auth/login" && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      const username = clean(body?.username, 60);
      const password = typeof body?.password === "string" ? body.password : "";
      const { data: s } = await supabase.from("settings").select("*").eq("id", 1).maybeSingle();
      if (!s) return json({ error: "Store is not configured yet." }, 500);

      const ok = username === s.admin_username && verifyPassword(password, s.admin_password as Json);
      if (!ok) return json({ error: "Incorrect username or password." }, 401);

      await ensureAdminPasswordUpgraded(supabase, s as Json, password);
      return new Response(JSON.stringify({ ok: true, user: { username } }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json", "Set-Cookie": sessionCookie(username) },
      });
    }

    if (path === "/auth/logout" && req.method === "POST") {
      return json({ ok: true }, 200, {
        headers: { ...corsHeaders, "Set-Cookie": clearCookie() },
      });
    }

    /* ------------------------------ admin ------------------------------ */

    const adminUsername = verifySession(getCookie(req, "hyped_session"));
    const isAdminPath = path.startsWith("/admin");
    if (isAdminPath && !adminUsername) {
      return json({ error: "Please sign in to continue." }, 401);
    }

    if (isAdminPath && adminUsername) {
      const { data: sRow } = await supabase
        .from("settings")
        .select("admin_username")
        .eq("id", 1)
        .maybeSingle();
      if (!sRow || sRow.admin_username !== adminUsername) {
        return json({ error: "Please sign in to continue." }, 401);
      }
    }

    if (path === "/admin/stats" && req.method === "GET") {
      const [ordersRes, productsRes, subsRes] = await Promise.all([
        supabase.from("orders").select("*"),
        supabase.from("products").select("*"),
        supabase.from("subscribers").select("*"),
      ]);
      if (ordersRes.error) throw ordersRes.error;
      const orders = (ordersRes.data ?? []).map(camelOrder);
      const products = (productsRes.data ?? []).map(camelProduct);
      const subscribers = subsRes.data ?? [];

      const active = orders.filter((o: Json) => o.status !== "cancelled");
      const revenue = round2(active.reduce((sum: number, o: Json) => sum + o.total, 0));
      const ordersByStatus: Record<string, number> = { new: 0, packed: 0, shipped: 0, delivered: 0, cancelled: 0 };
      for (const o of orders) if (o.status in ordersByStatus) ordersByStatus[o.status] += 1;

      const dayKey = (d: string | Date) => new Date(d).toISOString().slice(0, 10);
      const today = new Date();
      const last7 = [] as Json[];
      for (let i = 6; i >= 0; i -= 1) {
        const d = new Date(today.getTime() - i * 86_400_000);
        const key = dayKey(d);
        last7.push({
          date: key,
          label: d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
          revenue: 0,
        });
      }
      for (const o of active) {
        const key = dayKey(o.createdAt);
        const slot = last7.find((d) => d.date === key);
        if (slot) slot.revenue = round2(slot.revenue + o.total);
      }

      const productAgg = new Map<string, Json>();
      for (const o of active) {
        for (const item of o.items) {
          const entry = productAgg.get(item.productId) || {
            productId: item.productId,
            name: item.name,
            image: item.image,
            qty: 0,
            revenue: 0,
          };
          entry.qty += item.qty;
          entry.revenue = round2(entry.revenue + item.price * item.qty);
          entry.name = item.name;
          entry.image = item.image;
          productAgg.set(item.productId, entry);
        }
      }
      const topProducts = [...productAgg.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 4);

      return json({
        revenue,
        orderCount: orders.length,
        activeOrderCount: active.length,
        productCount: products.length,
        subscriberCount: subscribers.length,
        avgOrderValue: active.length ? round2(revenue / active.length) : 0,
        ordersByStatus,
        last7,
        topProducts,
        lowStock: products
          .filter((p: Json) => p.stock <= 5)
          .sort((a: Json, b: Json) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map((p: Json) => ({ id: p.id, name: p.name, stock: p.stock, image: p.images[0] })),
        recentOrders: [...orders]
          .sort((a: Json, b: Json) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, 5),
        subscribers: subscribers.slice(0, 5),
      });
    }

    if (path === "/admin/products" && req.method === "GET") {
      const { data, error } = await supabase.from("products").select("*");
      if (error) throw error;
      const products = (data ?? []).sort(
        (a: DbRow, b: DbRow) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
      return json({ products: products.map(camelProduct) });
    }

    if (path === "/admin/products" && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      const result = await validateProduct(supabase, body, null);
      if (result.error) return json({ error: result.error }, 400);
      const p = result.value!;
      if (p.featured) await supabase.from("products").update({ featured: false }).eq("featured", true);
      const { data, error } = await supabase.from("products").insert(p).select().single();
      if (error) throw error;
      return json({ product: camelProduct(data) }, 201);
    }

    let m = path.match(/^\/admin\/products\/([^/]+)$/);
    if (m) {
      const productId = decodeURIComponent(m[1]);
      if (req.method === "PUT") {
        const body = await req.json().catch(() => ({}));
        const result = await validateProduct(supabase, body, productId);
        if (result.error) return json({ error: result.error }, 400);
        const p = result.value!;
        if (p.featured) {
          await supabase.from("products").update({ featured: false }).neq("id", productId);
        }
        const { data, error } = await supabase
          .from("products")
          .update(p)
          .eq("id", productId)
          .select()
          .single();
        if (error) return json({ error: "Product not found." }, 404);
        return json({ product: camelProduct(data) });
      }
      if (req.method === "DELETE") {
        const { error } = await supabase.from("products").delete().eq("id", productId);
        if (error) return json({ error: "Product not found." }, 404);
        return json({ ok: true });
      }
    }

    if (path === "/admin/orders" && req.method === "GET") {
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return json({ orders: (data ?? []).map(camelOrder) });
    }

    m = path.match(/^\/admin\/orders\/([^/]+)$/);
    if (m && req.method === "PATCH") {
      const orderId = m[1];
      const body = await req.json().catch(() => ({}));
      const status = clean(body?.status, 20);
      if (!ORDER_STATUSES.includes(status)) return json({ error: "Invalid order status." }, 400);
      const { data, error } = await supabase
        .from("orders")
        .update({ status })
        .eq("id", orderId)
        .select()
        .single();
      if (error) return json({ error: "Order not found." }, 404);
      return json({ order: camelOrder(data) });
    }

    if (path === "/admin/subscribers" && req.method === "GET") {
      const { data, error } = await supabase
        .from("subscribers")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return json({ subscribers: data ?? [] });
    }

    m = path.match(/^\/admin\/subscribers\/([^/]+)$/);
    if (m && req.method === "DELETE") {
      const email = decodeURIComponent(m[1]).toLowerCase();
      const { error } = await supabase.from("subscribers").delete().eq("email", email);
      if (error) return json({ error: "Subscriber not found." }, 404);
      return json({ ok: true });
    }

    if (path === "/admin/settings" && req.method === "GET") {
      const { data, error } = await supabase.from("settings").select("*").eq("id", 1).maybeSingle();
      if (error) throw error;
      return json({
        settings: { ...camelSettings(data), adminUsername: data.admin_username },
      });
    }

    if (path === "/admin/settings" && req.method === "PUT") {
      const body = await req.json().catch(() => ({}));
      const next: Json = {};

      const fields: Record<string, number> = {
        siteName: 48,
        tagline: 160,
        announcement: 200,
        heroEyebrow: 70,
        heroTitle: 90,
        heroDescription: 360,
        heroNote: 360,
        heroFooterNote: 140,
        currencySymbol: 4,
        email: 120,
        instagram: 90,
        footerText: 320,
        adminUsername: 32,
      };
      for (const [key, max] of Object.entries(fields)) {
        if (key in body) {
          if (typeof body[key] !== "string") return json({ error: `${key} must be text.` }, 400);
          next[key] = body[key].trim().slice(0, max);
        }
      }

      if (typeof next.siteName === "string" && next.siteName.length < 1) {
        return json({ error: "Site name cannot be empty." }, 400);
      }
      if (typeof next.adminUsername === "string" && !/^[a-zA-Z0-9_.-]{3,32}$/.test(next.adminUsername)) {
        return json({ error: "Admin username must be 3–32 characters (letters, numbers, . _ -)." }, 400);
      }
      if ("accent" in body) {
        if (!HEX_RE.test(body.accent)) {
          return json({ error: "Accent colour must be a hex value like #f4581f." }, 400);
        }
        next.accent = body.accent;
      }
      if ("heroImage" in body) {
        const heroImage = clean(body.heroImage, 600);
        if (!IMAGE_PATH_RE.test(heroImage)) {
          return json({ error: "Hero image must be an uploaded image or a valid URL." }, 400);
        }
        next.heroImage = heroImage;
      }
      if ("currencySymbol" in body && !next.currencySymbol) next.currencySymbol = "$";

      const columnMap: Record<string, string> = {
        siteName: "site_name",
        tagline: "tagline",
        announcement: "announcement",
        heroEyebrow: "hero_eyebrow",
        heroTitle: "hero_title",
        heroDescription: "hero_description",
        heroNote: "hero_note",
        heroFooterNote: "hero_footer_note",
        currencySymbol: "currency_symbol",
        email: "email",
        instagram: "instagram",
        footerText: "footer_text",
        adminUsername: "admin_username",
      };
      const update: Json = { updated_at: new Date().toISOString() };
      for (const [camel, snake] of Object.entries(columnMap)) {
        if (camel in next) update[snake] = next[camel];
      }
      if ("accent" in next) update.accent = next.accent;
      if ("heroImage" in next) update.hero_image = next.heroImage;

      const { data, error } = await supabase.from("settings").update(update).eq("id", 1).select().single();
      if (error) throw error;
      return json({ settings: camelSettings(data), adminUsername: data.admin_username });
    }

    if (path === "/admin/password" && req.method === "PUT") {
      const body = await req.json().catch(() => ({}));
      const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
      const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";
      const { data: s } = await supabase.from("settings").select("admin_password").eq("id", 1).maybeSingle();
      if (!s || !verifyPassword(currentPassword, s.admin_password as Json)) {
        return json({ error: "Current password is incorrect." }, 400);
      }
      if (newPassword.length < 6) return json({ error: "New password must be at least 6 characters." }, 400);
      if (newPassword.length > 120) return json({ error: "New password is too long." }, 400);
      const { error } = await supabase
        .from("settings")
        .update({ admin_password: hashPassword(newPassword), updated_at: new Date().toISOString() })
        .eq("id", 1);
      if (error) throw error;
      return json({ ok: true });
    }

    /* --------------------------- uploads -------------------------------- */
    // Images are stored as rows in a dedicated table (base64 payload); the
    // /uploads/:name route serves them back with the right content type.

    if (path === "/admin/upload" && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      const dataUrl = typeof body?.dataUrl === "string" ? body.dataUrl : "";
      const match = /^data:(image\/[a-z+.-]+);base64,([A-Za-z0-9+/=\r\n]+)$/.exec(dataUrl);
      if (!match) return json({ error: "Unsupported image data." }, 400);
      const mime = match[1].toLowerCase();
      const ext = { "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp" }[mime];
      if (!ext) return json({ error: "Only JPG, PNG and WebP images are supported." }, 400);
      const buf = Buffer.from(match[2], "base64");
      if (buf.length > 8 * 1024 * 1024) {
        return json({ error: "Image is too large (max 8MB after compression)." }, 413);
      }
      const filename = `${Date.now()}-${randomBytes(4).toString("hex")}.${ext}`;
      const { error } = await supabase.from("uploads").insert({
        name: filename,
        mime,
        data: buf.toString("base64"),
      });
      if (error) throw error;
      return json({ url: `/uploads/${filename}`, bytes: buf.length }, 201);
    }

    m = path.match(/^\/uploads\/([A-Za-z0-9._-]+)$/);
    if (m && req.method === "GET") {
      const { data } = await supabase
        .from("uploads")
        .select("mime, data")
        .eq("name", m[1])
        .maybeSingle();
      if (!data) return json({ error: "Not found." }, 404);
      return new Response(Buffer.from(data.data, "base64"), {
        headers: {
          ...corsHeaders,
          "Content-Type": data.mime,
          "Cache-Control": "public, max-age=604800",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    return json({ error: "API route not found." }, 404);
  } catch (err: any) {
    console.error(err);
    const msg = String(err?.message || "");
    if (msg.includes("too large")) return json({ error: "That image is too large. Try a smaller file." }, 413);
    return json({ error: "Something went wrong on our side." }, 500);
  }
});
