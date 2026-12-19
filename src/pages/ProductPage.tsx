import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  Truck,
} from 'lucide-react'
import { Header } from '../components/Header'
import { Footer } from '../components/Footer'
import { ProductCard } from '../components/ProductCard'
import { useShop } from '../lib/shop'
import { categoryLabel, classNames } from '../lib/format'
import NotFound from './NotFound'

export default function ProductPage() {
  const { id } = useParams()
  const { products, money, addToCart } = useShop()
  const product = products.find((p) => p.id === id)

  const [imageIdx, setImageIdx] = useState(0)
  const [size, setSize] = useState('')
  const [qty, setQty] = useState(1)

  useEffect(() => {
    setImageIdx(0)
    setQty(1)
    setSize(product?.sizes[0] || '')
  }, [product?.id])

  const related = useMemo(() => {
    if (!product) return []
    const others = products.filter((p) => p.id !== product.id)
    const same = others.filter(
      (p) =>
        p.category === product.category ||
        p.category === 'unisex' ||
        product.category === 'unisex',
    )
    return (same.length >= 4 ? same : [...same, ...others.filter((p) => !same.includes(p))]).slice(0, 4)
  }, [products, product])

  if (!product) {
    return (
      <NotFound
        title="Product not found"
        message="This piece may have sold out or been removed from the collection."
      />
    )
  }

  const images = product.images.length > 0 ? product.images : ['/images/hoodie-orange.jpg']
  const currentImage = images[Math.min(imageIdx, images.length - 1)]
  const selectedSize = size || product.sizes[0] || ''
  const soldOut = product.stock <= 0
  const onSale = product.compareAtPrice > product.price
  const discount = onSale ? Math.round((1 - product.price / product.compareAtPrice) * 100) : 0
  const lowStock = product.stock > 0 && product.stock <= 5

  return (
    <div className="site">
      <Header />
      <main className="page">
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/">
            <ChevronLeft size={14} /> Home
          </Link>
          <span>/</span>
          <Link to="/store">Store</Link>
          <span>/</span>
          <span className="crumb-current">{product.name}</span>
        </nav>

        <div className="pd">
          <div className="pd-gallery">
            <div className="pd-main">
              <img src={currentImage} alt={product.name} />
              <div className="pd-tags">
                {product.badge && <span className="pcard-badge">{product.badge}</span>}
                {onSale && <span className="pcard-sale">−{discount}%</span>}
                {soldOut && <span className="pcard-badge pcard-sold">Sold out</span>}
              </div>
            </div>
            {images.length > 1 && (
              <div className="pd-thumbs">
                {images.map((img, i) => (
                  <button
                    key={`${img}-${i}`}
                    type="button"
                    className={classNames('pd-thumb', i === imageIdx && 'on')}
                    onClick={() => setImageIdx(i)}
                    aria-label={`View image ${i + 1}`}
                    aria-pressed={i === imageIdx}
                  >
                    <img src={img} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="pd-info">
            <div className="pd-meta">
              <span className="chip chip-static">{categoryLabel(product.category)}</span>
              <span className="pd-sku">SKU · {product.id.replace(/-/g, ' ').toUpperCase()}</span>
            </div>
            <h1>{product.name}</h1>
            {product.subtitle && <p className="pd-sub">{product.subtitle}</p>}

            <div className="pd-price-row">
              <span className="pd-price">{money(product.price)}</span>
              {onSale && (
                <>
                  <s>{money(product.compareAtPrice)}</s>
                  <span className="pd-save">Save {money(product.compareAtPrice - product.price)}</span>
                </>
              )}
            </div>

            {product.description && <p className="pd-desc">{product.description}</p>}

            <div className="pd-block">
              <div className="pd-label-row">
                <span className="pd-label">Select size</span>
                <span className="pd-fit">Oversized fit · size down for regular</span>
              </div>
              <div className="size-row" role="group" aria-label="Choose size">
                {product.sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={classNames('size-btn', selectedSize === s && 'on')}
                    onClick={() => setSize(s)}
                    aria-pressed={selectedSize === s}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="pd-buy">
              <div className="qty" aria-label="Quantity">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  disabled={qty <= 1}
                >
                  <Minus size={15} />
                </button>
                <span>{qty}</span>
                <button
                  type="button"
                  onClick={() =>
                    setQty((q) => Math.min(q + 1, Math.max(1, Math.min(20, product.stock)) ))
                  }
                  aria-label="Increase quantity"
                  disabled={qty >= Math.min(20, product.stock)}
                >
                  <Plus size={15} />
                </button>
              </div>
              <button
                type="button"
                className="add-btn"
                disabled={soldOut}
                onClick={() => addToCart(product, selectedSize, qty, true)}
              >
                {soldOut ? 'Sold out' : `Add to cart · ${money(product.price * qty)}`}
              </button>
            </div>

            <div className={classNames('stock-line', lowStock && 'low', soldOut && 'out')}>
              <span className="stock-dot" />
              {soldOut
                ? 'Sold out — this run is finished.'
                : lowStock
                  ? `Only ${product.stock} left in this run — no restocks.`
                  : `In stock · ${product.stock} available · ships in 1–2 business days.`}
            </div>

            {product.details.length > 0 && (
              <ul className="pd-details">
                {product.details.map((d) => (
                  <li key={d}>
                    <Check size={15} /> {d}
                  </li>
                ))}
              </ul>
            )}

            <div className="pd-perks">
              <div>
                <Truck size={18} />
                <span>
                  <strong>Free shipping over $150</strong>
                  Tracked worldwide delivery
                </span>
              </div>
              <div>
                <RotateCcw size={18} />
                <span>
                  <strong>14-day returns</strong>
                  Easy exchanges, no fuss
                </span>
              </div>
              <div>
                <ShieldCheck size={18} />
                <span>
                  <strong>Secure checkout</strong>
                  No card details stored
                </span>
              </div>
            </div>
          </div>
        </div>

        {related.length > 0 && (
          <section className="section related">
            <div className="section-head">
              <div>
                <span className="eyebrow">Complete the fit</span>
                <h2>You might also like</h2>
              </div>
              <Link to="/store" className="link-pill">
                Shop all <ArrowLeft size={15} style={{ transform: 'rotate(180deg)' }} />
              </Link>
            </div>
            <div className="product-grid">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}
