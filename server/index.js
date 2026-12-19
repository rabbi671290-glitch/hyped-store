import express from 'express'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import {
  ROOT,
  DATA_DIR,
  DB_FILE,
  UPLOAD_DIR,
  DIST_DIR,
  readDb,
  writeDb,
  ensureDb,
  hashPassword,
  verifyPassword,
} from './db.js'

ensureDb()

const app = express()
const PORT = Number(process.env.PORT) || 3001
const COOKIE = 'hyped_session'
const SESSION_TTL = 7 * 24 * 60 * 60 * 1000

app.disable('x-powered-by')
app.set('trust proxy', 1)
app.use(express.json({ limit: '15mb' }))

/* ------------------------------------------------------------------ */
/*  Sessions                                                           */
/* ------------------------------------------------------------------ */

const SECRET_FILE = path.join(DATA_DIR, '.secret')
function getSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET
  if (!fs.existsSync(SECRET_FILE)) {
    fs.writeFileSync(SECRET_FILE, crypto.randomBytes(48).toString('hex'), { mode: 0o600 })
  }
  return fs.readFileSync(SECRET_FILE, 'utf8').trim()
}

function signSession(username) {
  const payload = Buffer.from(
    JSON.stringify({ sub: username, exp: Date.now() + SESSION_TTL }),
  ).toString('base64url')
  const sig = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url')
  return `${payload}.${sig}`
}

function parseCookies(req) {
  const out = {}
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=')
    if (i === -1) continue
    try {
      out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim())
    } catch {
      /* ignore malformed cookie */
    }
  }
  return out
}

function currentAdmin(req) {
  const token = parseCookies(req)[COOKIE]
  if (!token) return null
  const [payload, sig] = token.split('.')
  if (!payload || !sig) return null
  const expected = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url')
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (!data.sub || !data.exp || data.exp < Date.now()) return null
    const db = readDb()
    if (data.sub !== db.settings.adminUsername) return null
    return { username: data.sub }
  } catch {
    return null
  }
}

function setSessionCookie(res, username) {
  res.cookie(COOKIE, signSession(username), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL,
    secure: process.env.COOKIE_SECURE === 'true',
  })
}

function requireAuth(req, res, next) {
  const admin = currentAdmin(req)
  if (!admin) return res.status(401).json({ error: 'Please sign in to continue.' })
  req.admin = admin
  next()
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const clean = (value, max = 500) =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100
const CATEGORIES = ['men', 'women', 'unisex']
const IMAGE_PATH_RE = /^(https?:\/\/|\/(?:uploads|images)\/)/i
const HEX_RE = /^#[0-9a-fA-F]{6}$/

function publicSettings(s) {
  const { adminUsername: _u, adminPassword: _p, ...rest } = s
  return {
    ...rest,
    // Lets the login screen stop advertising the starter password once it changes.
    demoLogin: s.adminUsername === 'admin' && verifyPassword('admin123', s.adminPassword),
  }
}

function sortProducts(products) {
  return [...products].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )
}

function slugify(value) {
  return (
    String(value)
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/[\s_]+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 56) || 'product'
  )
}

function validateProduct(input, db, existingId = null) {
  const errors = []
  const name = clean(input?.name, 90)
  if (name.length < 2) errors.push('Product name is required.')

  const price = Number(input?.price)
  if (!Number.isFinite(price) || price < 0 || price > 1_000_000) {
    errors.push('Enter a valid price.')
  }
  const compareRaw = Number(input?.compareAtPrice || 0)
  const compareAtPrice = Number.isFinite(compareRaw) && compareRaw > 0 ? round2(compareRaw) : 0

  const category = CATEGORIES.includes(input?.category) ? input.category : 'unisex'

  let sizes = Array.isArray(input?.sizes)
    ? input.sizes.map((s) => clean(s, 20)).filter(Boolean)
    : []
  sizes = [...new Set(sizes)].slice(0, 12)
  if (!sizes.length) errors.push('Add at least one size.')

  let images = Array.isArray(input?.images)
    ? input.images.map((s) => clean(s, 600)).filter((s) => IMAGE_PATH_RE.test(s))
    : []
  images = [...new Set(images)].slice(0, 8)
  if (!images.length) errors.push('Add at least one product image.')

  let details = Array.isArray(input?.details)
    ? input.details.map((d) => clean(d, 160)).filter(Boolean)
    : []
  details = details.slice(0, 10)

  const stockRaw = Number(input?.stock)
  const stock = Number.isFinite(stockRaw) ? Math.max(0, Math.min(99_999, Math.floor(stockRaw))) : 0

  if (errors.length) return { error: errors[0], errors }

  const id = existingId || (() => {
    const base = slugify(name)
    let candidate = base
    let i = 2
    while (db.products.some((p) => p.id === candidate)) candidate = `${base}-${i++}`
    return candidate
  })()

  return {
    value: {
      id,
      name,
      subtitle: clean(input?.subtitle, 120),
      category,
      price: round2(price),
      compareAtPrice,
      badge: clean(input?.badge, 30),
      description: clean(input?.description, 3000),
      details,
      sizes,
      images,
      featured: Boolean(input?.featured),
      stock,
      createdAt: existingId
        ? db.products.find((p) => p.id === existingId)?.createdAt || new Date().toISOString()
        : new Date().toISOString(),
    },
  }
}

/* ------------------------------------------------------------------ */
/*  Public API                                                         */
/* ------------------------------------------------------------------ */

app.get('/api/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }))

app.get('/api/bootstrap', (_req, res) => {
  const db = readDb()
  res.json({
    settings: publicSettings(db.settings),
    products: sortProducts(db.products),
  })
})

app.post('/api/newsletter', (req, res) => {
  const email = clean(req.body?.email, 120).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' })
  }
  const db = readDb()
  if (db.subscribers.some((s) => s.email === email)) {
    return res.json({ ok: true, already: true, message: "You're already on the list." })
  }
  db.subscribers.unshift({ email, createdAt: new Date().toISOString() })
  writeDb(db)
  res.status(201).json({ ok: true, already: false, message: "You're in. Watch your inbox." })
})

app.post('/api/orders', (req, res) => {
  const db = readDb()
  const items = req.body?.items
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Your bag is empty.' })
  }
  if (items.length > 40) return res.status(400).json({ error: 'Too many items in one order.' })

  const customer = {
    name: clean(req.body?.customer?.name, 80),
    phone: clean(req.body?.customer?.phone, 40),
    address: clean(req.body?.customer?.address, 300),
    note: clean(req.body?.customer?.note, 300),
  }
  if (!customer.name || !customer.phone || customer.address.length < 8) {
    return res
      .status(400)
      .json({ error: 'Please complete your name, phone number and shipping address.' })
  }

  const merged = new Map()
  for (const raw of items) {
    const product = db.products.find((p) => p.id === raw?.productId)
    if (!product) {
      return res.status(400).json({ error: 'A product in your bag is no longer available.' })
    }
    const qty = Math.floor(Number(raw?.qty))
    if (!Number.isFinite(qty) || qty < 1 || qty > 20) {
      return res.status(400).json({ error: 'Invalid quantity.' })
    }
    const size = clean(raw?.size, 20)
    if (!product.sizes.includes(size)) {
      return res.status(400).json({ error: `Please choose a valid size for ${product.name}.` })
    }
    const key = `${product.id}::${size}`
    const prev = merged.get(key)
    if (prev) prev.qty = Math.min(20, prev.qty + qty)
    else merged.set(key, { product, size, qty })
  }

  const neededByProduct = new Map()
  for (const entry of merged.values()) {
    neededByProduct.set(
      entry.product.id,
      (neededByProduct.get(entry.product.id) || 0) + entry.qty,
    )
  }
  for (const [productId, qty] of neededByProduct) {
    const product = db.products.find((p) => p.id === productId)
    if (product.stock < qty) {
      return res.status(409).json({
        error: `Only ${product.stock} left of ${product.name}. Please adjust your bag.`,
      })
    }
  }

  const orderItems = [...merged.values()].map(({ product, size, qty }) => ({
    productId: product.id,
    name: product.name,
    image: product.images[0],
    size,
    qty,
    price: product.price,
  }))
  const subtotal = round2(orderItems.reduce((sum, i) => sum + i.price * i.qty, 0))
  const shipping = subtotal >= 150 ? 0 : 12
  const lastNumber = db.orders.reduce((max, o) => {
    const n = Number(String(o.number).replace(/\D/g, ''))
    return Number.isFinite(n) ? Math.max(max, n) : max
  }, 1040)

  const order = {
    id: crypto.randomUUID(),
    number: `HP-${lastNumber + 1}`,
    customer,
    items: orderItems,
    subtotal,
    shipping,
    total: round2(subtotal + shipping),
    status: 'new',
    createdAt: new Date().toISOString(),
  }

  for (const [productId, qty] of neededByProduct) {
    const product = db.products.find((p) => p.id === productId)
    product.stock = Math.max(0, product.stock - qty)
  }
  db.orders.unshift(order)
  writeDb(db)
  res.status(201).json({
    order: {
      number: order.number,
      total: order.total,
      subtotal: order.subtotal,
      shipping: order.shipping,
      status: order.status,
      createdAt: order.createdAt,
    },
  })
})

/* ------------------------------------------------------------------ */
/*  Auth API                                                           */
/* ------------------------------------------------------------------ */

// Simple in-memory brute-force guard: max 8 failed attempts / 10 min / IP.
const loginAttempts = new Map()
const ATTEMPT_WINDOW = 10 * 60 * 1000
const ATTEMPT_MAX = 8

app.post('/api/auth/login', (req, res) => {
  const ip = req.ip || 'unknown'
  const now = Date.now()
  const record = loginAttempts.get(ip)
  if (record && record.resetAt > now && record.count >= ATTEMPT_MAX) {
    return res
      .status(429)
      .json({ error: 'Too many attempts. Please try again in a few minutes.' })
  }
  const db = readDb()
  const username = clean(req.body?.username, 60)
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  const ok =
    username === db.settings.adminUsername && verifyPassword(password, db.settings.adminPassword)

  if (!ok) {
    const current = record && record.resetAt > now ? record : { count: 0, resetAt: now + ATTEMPT_WINDOW }
    current.count += 1
    loginAttempts.set(ip, current)
    return res.status(401).json({ error: 'Incorrect username or password.' })
  }

  loginAttempts.delete(ip)
  setSessionCookie(res, username)
  res.json({ ok: true, user: { username } })
})

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie(COOKIE, { path: '/' })
  res.json({ ok: true })
})

app.get('/api/auth/me', (req, res) => {
  const admin = currentAdmin(req)
  if (!admin) return res.json({ user: null })
  res.json({ user: admin })
})

/* ------------------------------------------------------------------ */
/*  Admin API                                                          */
/* ------------------------------------------------------------------ */

app.use('/api/admin', requireAuth)

app.get('/api/admin/stats', (_req, res) => {
  const db = readDb()
  const active = db.orders.filter((o) => o.status !== 'cancelled')
  const revenue = round2(active.reduce((sum, o) => sum + o.total, 0))
  const ordersByStatus = { new: 0, packed: 0, shipped: 0, delivered: 0, cancelled: 0 }
  for (const o of db.orders) {
    if (o.status in ordersByStatus) ordersByStatus[o.status] += 1
  }

  // Last 7 days revenue (oldest -> newest)
  const dayKey = (d) => new Date(d).toISOString().slice(0, 10)
  const today = new Date()
  const last7 = []
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(today.getTime() - i * 86_400_000)
    const key = dayKey(d)
    last7.push({
      date: key,
      label: d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
      revenue: 0,
    })
  }
  for (const o of active) {
    const key = dayKey(o.createdAt)
    const slot = last7.find((d) => d.date === key)
    if (slot) slot.revenue = round2(slot.revenue + o.total)
  }

  const productAgg = new Map()
  for (const o of active) {
    for (const item of o.items) {
      const entry = productAgg.get(item.productId) || {
        productId: item.productId,
        name: item.name,
        image: item.image,
        qty: 0,
        revenue: 0,
      }
      entry.qty += item.qty
      entry.revenue = round2(entry.revenue + item.price * item.qty)
      entry.name = item.name
      entry.image = item.image
      productAgg.set(item.productId, entry)
    }
  }
  const topProducts = [...productAgg.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 4)

  res.json({
    revenue,
    orderCount: db.orders.length,
    activeOrderCount: active.length,
    productCount: db.products.length,
    subscriberCount: db.subscribers.length,
    avgOrderValue: active.length ? round2(revenue / active.length) : 0,
    ordersByStatus,
    last7,
    topProducts,
    lowStock: sortProducts(db.products.filter((p) => p.stock <= 5)).map((p) => ({
      id: p.id,
      name: p.name,
      stock: p.stock,
      image: p.images[0],
    })),
    recentOrders: [...db.orders]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5),
    subscribers: db.subscribers.slice(0, 5),
  })
})

app.get('/api/admin/products', (_req, res) => {
  const db = readDb()
  res.json({ products: sortProducts(db.products) })
})

app.post('/api/admin/products', (req, res) => {
  const db = readDb()
  const result = validateProduct(req.body, db)
  if (result.error) return res.status(400).json({ error: result.error })
  const product = result.value
  if (product.featured) db.products.forEach((p) => (p.featured = false))
  db.products.push(product)
  writeDb(db)
  res.status(201).json({ product })
})

app.put('/api/admin/products/:id', (req, res) => {
  const db = readDb()
  const index = db.products.findIndex((p) => p.id === req.params.id)
  if (index === -1) return res.status(404).json({ error: 'Product not found.' })
  const result = validateProduct(req.body, db, req.params.id)
  if (result.error) return res.status(400).json({ error: result.error })
  const product = result.value
  if (product.featured) {
    db.products.forEach((p) => {
      if (p.id !== product.id) p.featured = false
    })
  }
  db.products[index] = product
  writeDb(db)
  res.json({ product })
})

app.delete('/api/admin/products/:id', (req, res) => {
  const db = readDb()
  const before = db.products.length
  db.products = db.products.filter((p) => p.id !== req.params.id)
  if (db.products.length === before) return res.status(404).json({ error: 'Product not found.' })
  writeDb(db)
  res.json({ ok: true })
})

app.get('/api/admin/orders', (_req, res) => {
  const db = readDb()
  res.json({
    orders: [...db.orders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    ),
  })
})

app.patch('/api/admin/orders/:id', (req, res) => {
  const statuses = ['new', 'packed', 'shipped', 'delivered', 'cancelled']
  const status = clean(req.body?.status, 20)
  if (!statuses.includes(status)) return res.status(400).json({ error: 'Invalid order status.' })
  const db = readDb()
  const order = db.orders.find((o) => o.id === req.params.id)
  if (!order) return res.status(404).json({ error: 'Order not found.' })
  order.status = status
  writeDb(db)
  res.json({ order })
})

app.get('/api/admin/subscribers', (_req, res) => {
  const db = readDb()
  res.json({ subscribers: db.subscribers })
})

app.delete('/api/admin/subscribers/:email', (req, res) => {
  const db = readDb()
  const email = decodeURIComponent(req.params.email).toLowerCase()
  const before = db.subscribers.length
  db.subscribers = db.subscribers.filter((s) => s.email !== email)
  if (db.subscribers.length === before) return res.status(404).json({ error: 'Subscriber not found.' })
  writeDb(db)
  res.json({ ok: true })
})

app.get('/api/admin/settings', (_req, res) => {
  const db = readDb()
  res.json({
    settings: { ...publicSettings(db.settings), adminUsername: db.settings.adminUsername },
  })
})

app.put('/api/admin/settings', (req, res) => {
  const db = readDb()
  const body = req.body || {}
  const next = { ...db.settings }

  const fields = {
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
  }
  for (const [key, max] of Object.entries(fields)) {
    if (key in body) {
      if (typeof body[key] !== 'string') {
        return res.status(400).json({ error: `${key} must be text.` })
      }
      next[key] = body[key].trim().slice(0, max)
    }
  }

  if (next.siteName.length < 1) return res.status(400).json({ error: 'Site name cannot be empty.' })
  if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(next.adminUsername)) {
    return res.status(400).json({ error: 'Admin username must be 3–32 characters (letters, numbers, . _ -).' })
  }
  if ('accent' in body) {
    if (!HEX_RE.test(body.accent)) return res.status(400).json({ error: 'Accent colour must be a hex value like #f4581f.' })
    next.accent = body.accent
  }
  if ('heroImage' in body) {
    const heroImage = clean(body.heroImage, 600)
    if (!IMAGE_PATH_RE.test(heroImage)) return res.status(400).json({ error: 'Hero image must be an uploaded image or a valid URL.' })
    next.heroImage = heroImage
  }
  if ('currencySymbol' in body && !next.currencySymbol) next.currencySymbol = '$'

  db.settings = next
  writeDb(db)

  // If the username changed, re-issue the session cookie for the current admin.
  if (next.adminUsername !== req.admin.username) setSessionCookie(res, next.adminUsername)

  res.json({ settings: publicSettings(next), adminUsername: next.adminUsername })
})

app.put('/api/admin/password', (req, res) => {
  const db = readDb()
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : ''
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : ''
  if (!verifyPassword(currentPassword, db.settings.adminPassword)) {
    return res.status(400).json({ error: 'Current password is incorrect.' })
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' })
  }
  if (newPassword.length > 120) return res.status(400).json({ error: 'New password is too long.' })
  db.settings.adminPassword = hashPassword(newPassword)
  writeDb(db)
  res.json({ ok: true })
})

/* ------------------------------------------------------------------ */
/*  Image uploads (base64 JSON -> file on disk)                        */
/* ------------------------------------------------------------------ */

const MIME_EXT = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

function detectImage(buf) {
  if (buf.length < 12) return null
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg'
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png'
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp'
  return null
}

app.post('/api/admin/upload', (req, res) => {
  const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : ''
  const match = /^data:(image\/[a-z+.-]+);base64,([A-Za-z0-9+/=\r\n]+)$/.exec(dataUrl)
  if (!match) return res.status(400).json({ error: 'Unsupported image data.' })
  const mime = match[1].toLowerCase()
  if (!MIME_EXT[mime]) {
    return res.status(400).json({ error: 'Only JPG, PNG and WebP images are supported.' })
  }
  const buf = Buffer.from(match[2], 'base64')
  if (buf.length > 8 * 1024 * 1024) {
    return res.status(413).json({ error: 'Image is too large (max 8MB after compression).' })
  }
  const realExt = detectImage(buf)
  if (!realExt) return res.status(400).json({ error: 'File is not a valid image.' })

  const filename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${realExt}`
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buf)
  res.status(201).json({ url: `/uploads/${filename}`, bytes: buf.length })
})

/* ------------------------------------------------------------------ */
/*  Static files                                                       */
/* ------------------------------------------------------------------ */

app.use(
  '/uploads',
  express.static(UPLOAD_DIR, {
    maxAge: '7d',
    setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
  }),
)

app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }))

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, { maxAge: '1h' }))
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    res.sendFile(path.join(DIST_DIR, 'index.html'))
  })
}

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err)
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'That image is too large. Try a smaller file.' })
  }
  res.status(500).json({ error: 'Something went wrong on our side.' })
})

app.listen(PORT, () => {
  console.log(`[hyped] API server running on http://localhost:${PORT}`)
  if (fs.existsSync(DIST_DIR)) console.log(`[hyped] Serving storefront from ${DIST_DIR}`)
  if (!fs.existsSync(DB_FILE)) console.log('[hyped] No database found yet.')
})
