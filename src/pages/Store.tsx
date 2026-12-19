import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { Header } from '../components/Header'
import { Footer } from '../components/Footer'
import { ProductCard } from '../components/ProductCard'
import { useShop } from '../lib/shop'
import { categoryLabel, classNames } from '../lib/format'
import type { Category } from '../lib/types'

type Mode = 'store' | 'men' | 'women'

const COPY: Record<Mode, { eyebrow: string; title: string; desc: string; img: string }> = {
  store: {
    eyebrow: 'The collection',
    title: 'The full store',
    desc: 'Every piece currently in rotation — heavyweight staples, limited outerwear and quiet accessories. Once a run is gone, it is gone.',
    img: '/images/hoodie-orange.jpg',
  },
  men: {
    eyebrow: 'Menswear',
    title: 'Menswear',
    desc: 'Oversized layers, washed denim and outerwear built to be worn hard and kept for years.',
    img: '/images/jacket-bomber.jpg',
  },
  women: {
    eyebrow: 'Womenswear',
    title: 'Womenswear',
    desc: 'Boxy fleece, utility layers and warm tones cut for movement and made to be mixed.',
    img: '/images/crewneck-orange.jpg',
  },
}

const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
]

export default function Store({ mode }: { mode: Mode }) {
  const { products } = useShop()
  const [searchParams, setSearchParams] = useSearchParams()
  const copy = COPY[mode]

  const allowed: Category[] =
    mode === 'store' ? ['men', 'women', 'unisex'] : mode === 'men' ? ['men', 'unisex'] : ['women', 'unisex']

  const requestedCat = searchParams.get('category') as Category | null
  const cat: Category | 'all' =
    requestedCat && allowed.includes(requestedCat) ? requestedCat : 'all'
  const requestedSort = searchParams.get('sort') || 'newest'
  const sort = SORTS.some((s) => s.value === requestedSort) ? requestedSort : 'newest'

  function setParam(key: string, value: string | null) {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    setSearchParams(next, { replace: true })
  }

  const filtered = useMemo(() => {
    const list = products
      .filter((p) => allowed.includes(p.category))
      .filter((p) => cat === 'all' || p.category === cat)
    const sorted = [...list]
    sorted.sort((a, b) => {
      if (sort === 'price-asc') return a.price - b.price
      if (sort === 'price-desc') return b.price - a.price
      if (sort === 'featured') {
        const diff = Number(b.featured) - Number(a.featured)
        if (diff !== 0) return diff
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })
    return sorted
  }, [products, mode, cat, sort])

  const chips: { key: Category | 'all'; label: string }[] = [
    { key: 'all', label: 'All' },
    ...allowed.map((c) => ({ key: c, label: categoryLabel(c) })),
  ]

  return (
    <div className="site">
      <Header />
      <main className="page">
        <section className="page-head">
          <div className="page-head-art" aria-hidden="true">
            <img src={copy.img} alt="" />
          </div>
          <div className="page-head-copy">
            <span className="eyebrow light">{copy.eyebrow}</span>
            <h1>{copy.title}</h1>
            <p>{copy.desc}</p>
          </div>
        </section>

        <div className="filter-bar">
          <div className="chips" role="group" aria-label="Filter by category">
            {chips.map((c) => (
              <button
                key={c.key}
                type="button"
                className={classNames('chip', cat === c.key && 'on')}
                onClick={() => setParam('category', c.key === 'all' ? null : c.key)}
                aria-pressed={cat === c.key}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="filter-right">
            <span className="result-count">
              {filtered.length} product{filtered.length === 1 ? '' : 's'}
            </span>
            <label className="sort-select">
              <span>Sort</span>
              <select
                value={sort}
                onChange={(e) =>
                  setParam('sort', e.target.value === 'newest' ? null : e.target.value)
                }
                aria-label="Sort products"
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {filtered.length > 0 ? (
          <div className="product-grid product-grid-store">
            {filtered.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h3>Nothing here yet</h3>
            <p>
              {products.length === 0
                ? 'The store is empty. Add products from the admin workspace and they will show up here instantly.'
                : 'No products match this filter. Try another category.'}
            </p>
            {cat !== 'all' && (
              <button type="button" className="link-pill" onClick={() => setParam('category', null)}>
                Clear filter <ArrowUpRight size={15} />
              </button>
            )}
            {products.length === 0 && (
              <Link to="/admin/products/new" className="link-pill">
                Add a product <ArrowUpRight size={15} />
              </Link>
            )}
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
