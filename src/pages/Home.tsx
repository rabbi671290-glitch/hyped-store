import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  Plus,
  ShieldCheck,
  Sparkles,
  Truck,
  Undo2,
} from 'lucide-react'
import { Header } from '../components/Header'
import { Footer } from '../components/Footer'
import { NewsletterForm } from '../components/NewsletterForm'
import { ProductCard } from '../components/ProductCard'
import { useShop } from '../lib/shop'
import { categoryLabel } from '../lib/format'
import type { Product } from '../lib/types'

function FeaturedCard({ product }: { product: Product }) {
  const { money, addToCart } = useShop()
  const [size, setSize] = useState(product.sizes[0] || '')
  const soldOut = product.stock <= 0

  return (
    <aside className="feature-card">
      <div className="feature-media">
        <img src={product.images[0]} alt={product.name} />
        <span className="feature-tag">
          {product.badge || (product.featured ? 'Featured' : categoryLabel(product.category))}
        </span>
        <div className="feature-sizes" role="group" aria-label="Choose size">
          {product.sizes.map((s) => (
            <button
              key={s}
              type="button"
              className={size === s ? 'on' : ''}
              onClick={() => setSize(s)}
              aria-pressed={size === s}
            >
              {s === 'One Size' ? 'OS' : s}
            </button>
          ))}
        </div>
        <span className="feature-view">Back view · 480gsm</span>
      </div>
      <div className="feature-info">
        <div>
          <Link to={`/product/${product.id}`} className="feature-name">
            {product.name}
          </Link>
          <div className="feature-sub">{product.subtitle || categoryLabel(product.category)}</div>
        </div>
        <div className="feature-price">{money(product.price)}</div>
      </div>
      <button
        type="button"
        className="feature-add"
        disabled={soldOut}
        onClick={() => addToCart(product, size, 1, true)}
      >
        {soldOut ? 'Sold out' : <><Plus size={18} /> Add to cart</>}
      </button>
      <Link to={`/product/${product.id}`} className="feature-more">
        View full details <ArrowUpRight size={14} />
      </Link>
    </aside>
  )
}

const TICKER = [
  'Drop 04 — Wounds Within',
  '480gsm heavyweight fleece',
  'Free shipping over $150',
  'Small-batch runs only',
  'Ships worldwide',
]

export default function Home() {
  const { settings, products } = useShop()
  const [activeId, setActiveId] = useState<string | null>(null)

  const featuredDefault = useMemo(
    () => products.find((p) => p.featured) || products[0],
    [products],
  )
  const active =
    products.find((p) => p.id === activeId) || featuredDefault || null

  if (!settings) return null

  const year = new Date().getFullYear()
  const arrivals = products.slice(0, 4)
  const rail = products.slice(0, 6)
  const thumbs = products.slice(0, 4)

  return (
    <div className="site">
      {settings.announcement && (
        <div className="announce">
          <span className="announce-pulse" />
          <span>{settings.announcement}</span>
          <Link to="/store">
            Shop the drop <ArrowRight size={13} />
          </Link>
        </div>
      )}

      <section className="hero">
        <div
          className="hero-art"
          style={{ backgroundImage: `url(${settings.heroImage})` }}
          aria-hidden="true"
        />
        <div className="hero-shade" aria-hidden="true" />

        <div className="hero-inner">
          <Header overlay />

          <div className="hero-body">
            <div className="hero-copy">
              <span className="glass-chip">
                <span className="pulse-dot" />
                {settings.heroEyebrow}
              </span>
              <h1>{settings.heroTitle}</h1>
              <p className="hero-lede">{settings.heroDescription}</p>

              <NewsletterForm />

              <p className="hero-note">{settings.heroNote}</p>

              <div className="hero-mini">
                {thumbs.length > 0 && (
                  <div className="hero-thumbs">
                    {thumbs.map((p) => (
                      <Link
                        key={p.id}
                        to={`/product/${p.id}`}
                        className="hero-thumb"
                        title={p.name}
                        aria-label={p.name}
                      >
                        <img src={p.images[0]} alt="" />
                      </Link>
                    ))}
                  </div>
                )}
                <Link to="/store" className="hero-viewmore">
                  View more <ArrowUpRight size={15} />
                </Link>
              </div>

              <p className="hero-tagline">{settings.tagline}</p>
            </div>

            <div className="hero-feature">
              {active ? (
                <FeaturedCard key={active.id} product={active} />
              ) : (
                <div className="feature-card feature-empty">
                  <Sparkles size={26} />
                  <h3>New drop loading soon</h3>
                  <p>The next release is being finished in the studio.</p>
                </div>
              )}
            </div>

            <div className="hero-rail" aria-label="Featured products">
              {rail.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={p.id === active?.id ? 'on' : ''}
                  onClick={() => setActiveId(p.id)}
                  aria-label={`Preview ${p.name}`}
                  aria-pressed={p.id === active?.id}
                >
                  <img src={p.images[0]} alt="" />
                </button>
              ))}
            </div>
          </div>

          <div className="hero-foot">
            <span>
              In © {year} {settings.siteName} — All Rights Reserved
            </span>
            <span>{settings.heroFooterNote}</span>
          </div>
        </div>
      </section>

      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          {[0, 1].map((copy) => (
            <div className="ticker-group" key={copy}>
              {TICKER.map((item) => (
                <span key={`${copy}-${item}`}>
                  {item} <i>✦</i>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <main>
        <section className="section" id="arrivals">
          <div className="section-head">
            <div>
              <span className="eyebrow">Fresh off the line</span>
              <h2>New arrivals</h2>
            </div>
            <Link to="/store" className="link-pill">
              View all products <ArrowUpRight size={15} />
            </Link>
          </div>
          {arrivals.length > 0 ? (
            <div className="product-grid">
              {arrivals.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <h3>No products yet</h3>
              <p>Sign in to the admin workspace to add your first product.</p>
              <Link to="/admin/login" className="link-pill">
                Open admin workspace <ArrowUpRight size={15} />
              </Link>
            </div>
          )}
        </section>

        <section className="perks" aria-label="Store benefits">
          <div>
            <Truck size={19} />
            <div>
              <strong>Free shipping over $150</strong>
              <span>Tracked worldwide delivery</span>
            </div>
          </div>
          <div>
            <Undo2 size={19} />
            <div>
              <strong>14-day easy returns</strong>
              <span>No questions, no restocking fees</span>
            </div>
          </div>
          <div>
            <ShieldCheck size={19} />
            <div>
              <strong>Secure checkout</strong>
              <span>Your details stay private</span>
            </div>
          </div>
          <div>
            <Sparkles size={19} />
            <div>
              <strong>Small-batch quality</strong>
              <span>Never mass-produced</span>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="section-head">
            <div>
              <span className="eyebrow">Shop by wardrobe</span>
              <h2>Two lanes. One attitude.</h2>
            </div>
          </div>
          <div className="cat-grid">
            <Link to="/men" className="cat-card">
              <img src="/images/hero.jpg" alt="Menswear collection" loading="lazy" />
              <div className="cat-shade" />
              <div className="cat-info">
                <span className="cat-kicker">Menswear</span>
                <h3>Built for the cold walk home</h3>
                <span className="cat-cta">
                  Shop men <ArrowUpRight size={17} />
                </span>
              </div>
            </Link>
            <Link to="/women" className="cat-card">
              <img src="/images/crewneck-orange.jpg" alt="Womenswear collection" loading="lazy" />
              <div className="cat-shade" />
              <div className="cat-info">
                <span className="cat-kicker">Womenswear</span>
                <h3>Soft volume, sharp silhouettes</h3>
                <span className="cat-cta">
                  Shop women <ArrowUpRight size={17} />
                </span>
              </div>
            </Link>
          </div>
        </section>

        <section className="studio" id="studio">
          <div className="studio-media">
            <img src="/images/utility-jacket.jpg" alt="Studio lookbook" loading="lazy" />
            <span className="studio-quote">“Made in small runs, kept for a long time.”</span>
          </div>
          <div className="studio-copy">
            <span className="eyebrow">The studio</span>
            <h2>{settings.tagline}</h2>
            <p>{settings.footerText}</p>
            <div className="studio-stats">
              <div>
                <strong>
                  480<small>gsm</small>
                </strong>
                <span>Heavyweight fleece &amp; jersey</span>
              </div>
              <div>
                <strong>04</strong>
                <span>Considered drops a year</span>
              </div>
              <div>
                <strong>100%</strong>
                <span>Small-batch, no restocks</span>
              </div>
            </div>
            <Link to="/store" className="btn btn-light">
              Explore the collection <ArrowUpRight size={17} />
            </Link>
          </div>
        </section>

        <section className="cta">
          <div className="cta-copy">
            <span className="eyebrow dark">Drop 05 · Coming soon</span>
            <h2>
              First access.
              <br />
              Zero restocks.
            </h2>
          </div>
          <div className="cta-side">
            <p>
              Join the list for early access, restock alerts and 10% off your first order.
            </p>
            <NewsletterForm variant="solid" />
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
