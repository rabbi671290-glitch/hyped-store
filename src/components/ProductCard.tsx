import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import type { Product } from '../lib/types'
import { categoryLabel, classNames } from '../lib/format'
import { useShop } from '../lib/shop'

export function ProductCard({ product: p }: { product: Product }) {
  const { money, addToCart } = useShop()
  const soldOut = p.stock <= 0
  const onSale = p.compareAtPrice > p.price
  const discount = onSale ? Math.round((1 - p.price / p.compareAtPrice) * 100) : 0
  const sizeText =
    p.sizes.length > 1 ? `${p.sizes[0]} – ${p.sizes[p.sizes.length - 1]}` : p.sizes[0] || 'One size'

  return (
    <article className="pcard">
      <div className="pcard-media">
        <Link to={`/product/${p.id}`} className="pcard-link" aria-label={p.name}>
          <img src={p.images[0]} alt={p.name} loading="lazy" />
        </Link>
        <div className="pcard-tags">
          {p.badge && <span className="pcard-badge">{p.badge}</span>}
          {onSale && <span className="pcard-sale">−{discount}%</span>}
          {soldOut && <span className="pcard-badge pcard-sold">Sold out</span>}
        </div>
        <button
          type="button"
          className="pcard-quick"
          disabled={soldOut}
          onClick={() => addToCart(p, p.sizes[0], 1, false)}
          aria-label={`Quick add ${p.name} in size ${p.sizes[0]}`}
        >
          <Plus size={15} /> {soldOut ? 'Sold out' : `Quick add · ${p.sizes[0]}`}
        </button>
      </div>
      <div className="pcard-row">
        <div className="pcard-info">
          <div className="pcard-cat">
            {categoryLabel(p.category)} · {sizeText}
          </div>
          <h3 className="pcard-name">
            <Link to={`/product/${p.id}`}>{p.name}</Link>
          </h3>
        </div>
        <div className={classNames('pcard-price', onSale && 'has-sale')}>
          {onSale && <s>{money(p.compareAtPrice)}</s>}
          <span>{money(p.price)}</span>
        </div>
      </div>
    </article>
  )
}
