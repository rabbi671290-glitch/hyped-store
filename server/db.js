import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const DATA_DIR = path.join(ROOT, 'data')
export const DB_FILE = path.join(DATA_DIR, 'db.json')
export const UPLOAD_DIR = path.join(ROOT, 'public', 'uploads')
export const IMAGES_DIR = path.join(ROOT, 'public', 'images')
export const DIST_DIR = path.join(ROOT, 'dist')

fs.mkdirSync(DATA_DIR, { recursive: true })
fs.mkdirSync(UPLOAD_DIR, { recursive: true })

/* ------------------------------------------------------------------ */
/*  Passwords (scrypt, no external deps)                               */
/* ------------------------------------------------------------------ */

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return {
    salt,
    hash: crypto.scryptSync(String(password), salt, 64).toString('hex'),
  }
}

export function verifyPassword(password, record) {
  if (!record?.salt || !record?.hash) return false
  const attempt = crypto.scryptSync(String(password), record.salt, 64)
  const expected = Buffer.from(record.hash, 'hex')
  return attempt.length === expected.length && crypto.timingSafeEqual(attempt, expected)
}

/* ------------------------------------------------------------------ */
/*  Tiny JSON database with atomic writes                              */
/* ------------------------------------------------------------------ */

export function readDb() {
  if (!fs.existsSync(DB_FILE)) return createSeed()
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))
}

export function writeDb(db) {
  const tmp = `${DB_FILE}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2))
  fs.renameSync(tmp, DB_FILE)
}

export function ensureDb() {
  if (!fs.existsSync(DB_FILE)) writeDb(createSeed())
}

/* ------------------------------------------------------------------ */
/*  Seed data                                                          */
/* ------------------------------------------------------------------ */

export function asset(name) {
  for (const ext of ['jpg', 'jpeg', 'png', 'webp']) {
    if (fs.existsSync(path.join(IMAGES_DIR, `${name}.${ext}`))) return `/images/${name}.${ext}`
  }
  return `/images/${name}.jpg`
}

const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString()

const PRODUCT_SEED = [
  {
    id: 'wounds-within-orange-hoodie',
    name: 'Wounds Within Orange Hoodie',
    subtitle: 'Heavyweight 480gsm fleece · garment dyed',
    category: 'unisex',
    price: 799,
    compareAtPrice: 899,
    badge: 'Best seller',
    description:
      'Our flagship silhouette. A 480gsm brushed-back fleece hoodie, garment dyed in a burnt signal orange that fades differently on every body. Dropped shoulders, boxy cropped hem and a double-layer hood built to hold its shape. The back carries our Wounds Within artwork — a reminder that the battles nobody sees are the ones that stitch us together.',
    details: ['480gsm heavyweight cotton fleece', 'Garment dyed — expect unique fading', 'Boxy oversized fit, size down for a regular fit', 'Double-layer hood with flat drawcords'],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    images: [asset('hoodie-orange'), asset('hero')],
    featured: true,
    stock: 24,
    createdAt: daysAgo(2),
  },
  {
    id: 'static-noise-black-sweatshirt',
    name: 'Static Noise Black Sweatshirt',
    subtitle: 'Washed black crew · relaxed shoulder',
    category: 'unisex',
    price: 189,
    compareAtPrice: 0,
    badge: 'New',
    description:
      'A crewneck with the volume turned down. Washed black loopback cotton, dropped shoulders and a ribbed collar that sits just right. Small contrast embroidery on the chest, nothing louder than it needs to be.',
    details: ['400gsm loopback cotton', 'Washed black finish', 'Relaxed fit', 'Subtle chest embroidery'],
    sizes: ['S', 'M', 'L', 'XL'],
    images: [asset('sweatshirt-black')],
    featured: false,
    stock: 38,
    createdAt: daysAgo(5),
  },
  {
    id: 'void-heavyweight-tee',
    name: 'Void Heavyweight Tee',
    subtitle: 'Boxy fit · 260gsm open-end cotton',
    category: 'unisex',
    price: 79,
    compareAtPrice: 0,
    badge: 'Essential',
    description:
      'The tee everything else is built around. 260gsm open-end cotton with a dry hand feel, wide ribbed neck and a boxy body that keeps its shape wash after wash. Pigment dyed in deep void black.',
    details: ['260gsm open-end cotton', 'Boxy fit with wide neck rib', 'Pigment dyed black', 'Pre-shrunk'],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    images: [asset('tee-black')],
    featured: false,
    stock: 64,
    createdAt: daysAgo(7),
  },
  {
    id: 'rust-flight-bomber',
    name: 'Rust Flight Bomber',
    subtitle: 'Crinkled nylon · contrast lining',
    category: 'men',
    price: 329,
    compareAtPrice: 379,
    badge: 'Limited',
    description:
      'A flight jacket pulled straight from a sun-faded archive. Crinkled nylon shell in washed rust, ribbed collar, cuffs and hem, and a roomy body for layering over hoodies. Built for cold platforms and late walks home.',
    details: ['Crinkled nylon shell', 'Ribbed collar, cuffs and hem', 'Two-way zip', 'Relaxed flight fit'],
    sizes: ['S', 'M', 'L', 'XL'],
    images: [asset('jacket-bomber')],
    featured: false,
    stock: 12,
    createdAt: daysAgo(9),
  },
  {
    id: 'sunset-orange-crewneck',
    name: 'Sunset Orange Crewneck',
    subtitle: 'Boxy crop · 420gsm brushed fleece',
    category: 'women',
    price: 139,
    compareAtPrice: 0,
    badge: 'New',
    description:
      'The colour of the last ten minutes of daylight. A boxy, slightly cropped crewneck in 420gsm brushed fleece with dropped shoulders and generous sleeves. Made to be worn until it is yours alone.',
    details: ['420gsm brushed fleece', 'Boxy cropped fit', 'Ribbed cuffs and hem', 'Signature sunset orange'],
    sizes: ['XS', 'S', 'M', 'L'],
    images: [asset('crewneck-orange')],
    featured: false,
    stock: 21,
    createdAt: daysAgo(1),
  },
  {
    id: 'field-utility-jacket',
    name: 'Field Utility Jacket',
    subtitle: 'Washed canvas · four-pocket build',
    category: 'women',
    price: 289,
    compareAtPrice: 0,
    badge: 'Editor pick',
    description:
      'An oversized field jacket in washed cotton canvas. Four bellows pockets, hidden storm placket, drawcord waist and a soft corduroy collar. Wears like something you borrowed from someone cooler and never gave back.',
    details: ['Washed cotton canvas', 'Four bellows pockets', 'Corduroy collar', 'Oversized fit'],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    images: [asset('utility-jacket')],
    featured: false,
    stock: 16,
    createdAt: daysAgo(12),
  },
  {
    id: 'ribbed-cuff-beanie',
    name: 'Ribbed Cuff Beanie',
    subtitle: 'Merino blend · deep cuff',
    category: 'unisex',
    price: 49,
    compareAtPrice: 0,
    badge: 'Essential',
    description:
      'A deep-cuff ribbed beanie knit from a soft merino blend. Sits high or slouched low, holds its shape and keeps its quiet black tone through the coldest mornings.',
    details: ['Merino wool blend', 'Deep ribbed cuff', 'One size fits most', 'Hand wash cold'],
    sizes: ['One Size'],
    images: [asset('beanie')],
    featured: false,
    stock: 52,
    createdAt: daysAgo(15),
  },
  {
    id: 'transit-utility-pack',
    name: 'Transit Utility Pack',
    subtitle: '20L recycled nylon · laptop sleeve',
    category: 'unisex',
    price: 149,
    compareAtPrice: 0,
    badge: '',
    description:
      'A clean 20L daypack in recycled navy nylon. Padded 15" laptop sleeve, quick-access front pocket, water-resistant finish and straps that actually sit comfortably on a full load.',
    details: ['20L capacity', 'Recycled navy nylon', 'Padded 15" laptop sleeve', 'Water-resistant coating'],
    sizes: ['One Size'],
    images: [asset('backpack')],
    featured: false,
    stock: 30,
    createdAt: daysAgo(18),
  },
  {
    id: 'washed-denim-jacket',
    name: 'Washed Denim Trucker',
    subtitle: 'Rigid selvedge · corduroy collar',
    category: 'men',
    price: 219,
    compareAtPrice: 269,
    badge: 'Restocked',
    description:
      'A trucker jacket cut a little roomier through the body, in rigid selvedge denim that breaks in to your posture. Contrast corduroy collar, copper hardware and a wash that already looks like it has a history.',
    details: ['Rigid selvedge denim', 'Corduroy collar', 'Copper hardware', 'Roomy classic fit'],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    images: [asset('denim-jacket'), asset('hoodie-grey')],
    featured: false,
    stock: 9,
    createdAt: daysAgo(22),
  },
]

function seedOrder(number, days, status, customer, itemsSpec) {
  const products = PRODUCT_SEED
  const items = itemsSpec.map(([id, size, qty]) => {
    const p = products.find((x) => x.id === id)
    return {
      productId: p.id,
      name: p.name,
      image: p.images[0],
      size,
      qty,
      price: p.price,
    }
  })
  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0)
  const shipping = subtotal >= 150 ? 0 : 12
  return {
    id: crypto.randomUUID(),
    number,
    customer,
    items,
    subtotal,
    shipping,
    total: subtotal + shipping,
    status,
    createdAt: daysAgo(days),
  }
}

export function createSeed() {
  return {
    settings: {
      siteName: 'Hyped!',
      tagline: 'Lifeless garments is a hub of innovation.',
      announcement: 'Drop 04 is live — complimentary worldwide shipping on orders over $150',
      heroEyebrow: 'New drop · Winter 2026',
      heroTitle: 'Wounds Within Orange Hoodie',
      heroDescription:
        'Wounds Within speaks to the battles no one sees, stitching together fragments of pain and resilience.',
      heroImage: asset('hero'),
      heroNote:
        'Perfect for scrolling endlessly, avoiding deep thoughts, and basking in the glory of boredom while it lasts.',
      heroFooterNote: 'Designed in Dhaka · Worn everywhere',
      currencySymbol: '$',
      accent: '#f4581f',
      email: 'hello@hyped.studio',
      instagram: '@hyped.studio',
      footerText:
        'Independent streetwear studio making heavyweight essentials in small, considered runs.',
      adminUsername: 'admin',
      adminPassword: hashPassword('admin123'),
    },
    products: PRODUCT_SEED,
    orders: [
      seedOrder('HP-1042', 0.2, 'new', { name: 'Arif Hasan', phone: '+8801711002233', address: 'House 12, Road 5, Dhanmondi, Dhaka', note: 'Please call before delivery.' }, [
        ['wounds-within-orange-hoodie', 'L', 1],
        ['ribbed-cuff-beanie', 'One Size', 1],
      ]),
      seedOrder('HP-1039', 1.4, 'shipped', { name: 'Maya Chen', phone: '+1 415 555 0132', address: '88 Valencia St, San Francisco, CA', note: '' }, [
        ['sunset-orange-crewneck', 'S', 1],
        ['void-heavyweight-tee', 'M', 1],
      ]),
      seedOrder('HP-1031', 3.2, 'delivered', { name: 'Tanvir Ahmed', phone: '+8801911223344', address: 'Flat 4B, Gulshan 2, Dhaka', note: '' }, [
        ['rust-flight-bomber', 'XL', 1],
        ['static-noise-black-sweatshirt', 'M', 1],
        ['transit-utility-pack', 'One Size', 1],
      ]),
      seedOrder('HP-1024', 6.5, 'delivered', { name: 'Sofia Rossi', phone: '+39 333 555 0198', address: 'Via Tortona 31, Milan', note: 'Gift wrap please.' }, [
        ['field-utility-jacket', 'M', 1],
      ]),
    ],
    subscribers: [
      { email: 'arif@example.com', createdAt: daysAgo(4) },
      { email: 'maya@example.com', createdAt: daysAgo(2) },
      { email: 'tanvir@example.com', createdAt: daysAgo(1) },
    ],
  }
}

/* CLI: node server/seed.js --force  (re-seeds the database) */
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--force') || !fs.existsSync(DB_FILE)) {
    writeDb(createSeed())
    console.log('Database seeded at', DB_FILE)
  } else {
    console.log('Database already exists. Use --force to overwrite it.')
  }
}
