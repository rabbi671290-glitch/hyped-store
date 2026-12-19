import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpRight, Search } from 'lucide-react'
import { useShop } from '../lib/shop'
import { categoryLabel } from '../lib/format'

export function SearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { products, money } = useShop()
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const onCloseRef = useRef(onClose)
  const navigate = useNavigate()

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    setQuery('')
    const t = window.setTimeout(() => inputRef.current?.focus(), 60)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(t)
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q
      ? products.filter((p) =>
          `${p.name} ${p.subtitle} ${p.category} ${p.badge}`.toLowerCase().includes(q),
        )
      : products
    return list.slice(0, 6)
  }, [products, query])

  if (!open) return null

  return createPortal(
    <div
      className="search-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="search-panel" role="dialog" aria-modal="true" aria-label="Search products">
        <div className="search-bar">
          <Search size={20} aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search hoodies, jackets, essentials…"
            aria-label="Search products"
          />
          <button type="button" className="search-esc" onClick={onClose}>
            Esc
          </button>
        </div>
        <div className="search-results">
          {results.length === 0 ? (
            <div className="search-empty">
              No matches for “{query}”. Try “hoodie” or “jacket”.
            </div>
          ) : (
            results.map((p) => (
              <button
                key={p.id}
                type="button"
                className="search-item"
                onClick={() => {
                  onClose()
                  navigate(`/product/${p.id}`)
                }}
              >
                <img src={p.images[0]} alt="" />
                <span className="search-item-info">
                  <strong>{p.name}</strong>
                  <small>{p.subtitle || categoryLabel(p.category)}</small>
                </span>
                <span className="search-item-price">{money(p.price)}</span>
              </button>
            ))
          )}
        </div>
        <div className="search-foot">
          <span>
            {query.trim()
              ? `${results.length} result${results.length === 1 ? '' : 's'}`
              : 'Popular right now'}
          </span>
          <Link to="/store" onClick={onClose}>
            Browse all products <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
    </div>,
    document.body,
  )
}
