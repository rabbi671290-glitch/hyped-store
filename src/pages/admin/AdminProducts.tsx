import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Package, Pencil, Plus, Search, Star, Trash2 } from 'lucide-react'
import { useShop } from '../../lib/shop'
import { api } from '../../lib/api'
import { categoryLabel, classNames } from '../../lib/format'
import type { Category, Product } from '../../lib/types'
import { ConfirmDialog } from '../../components/admin/ConfirmDialog'

type CatFilter = 'all' | Category

export default function AdminProducts() {
  const { products, money, refresh, toast } = useShop()
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState<CatFilter>('all')
  const [deleting, setDeleting] = useState<Product | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [featureBusy, setFeatureBusy] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return products
      .filter((p) => cat === 'all' || p.category === cat)
      .filter((p) => !q || `${p.name} ${p.subtitle} ${p.badge} ${p.id}`.toLowerCase().includes(q))
  }, [products, query, cat])

  async function toggleFeatured(p: Product) {
    setFeatureBusy(p.id)
    try {
      await api(`/api/admin/products/${p.id}`, {
        method: 'PUT',
        body: { ...p, featured: !p.featured },
      })
      await refresh()
      toast(
        !p.featured
          ? `"${p.name}" is now featured on the homepage.`
          : `"${p.name}" is no longer featured.`,
        'success',
      )
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update the product.', 'error')
    } finally {
      setFeatureBusy(null)
    }
  }

  async function confirmDelete() {
    if (!deleting) return
    setDeleteBusy(true)
    try {
      await api(`/api/admin/products/${deleting.id}`, { method: 'DELETE' })
      await refresh()
      toast(`"${deleting.name}" was deleted.`, 'success')
      setDeleting(null)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete the product.', 'error')
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <>
      <header className="admin-top">
        <div>
          <span className="eyebrow">Catalogue</span>
          <h1>Products</h1>
          <p>
            {products.length} product{products.length === 1 ? '' : 's'} in the store. Add, edit or
            delete — changes go live immediately.
          </p>
        </div>
        <div className="admin-top-actions">
          <Link to="/admin/products/new" className="btn btn-dark">
            <Plus size={17} /> Add product
          </Link>
        </div>
      </header>

      <div className="admin-toolbar">
        <div className="admin-search">
          <Search size={17} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products by name, badge or SKU…"
            aria-label="Search products"
          />
        </div>
        <div className="chips" role="group" aria-label="Filter products by category">
          {(['all', 'men', 'women', 'unisex'] as CatFilter[]).map((c) => (
            <button
              key={c}
              type="button"
              className={classNames('chip', cat === c && 'on')}
              onClick={() => setCat(c)}
              aria-pressed={cat === c}
            >
              {c === 'all' ? 'All' : categoryLabel(c)}
              <span className="chip-count">
                {c === 'all' ? products.length : products.filter((p) => p.category === c).length}
              </span>
            </button>
          ))}
        </div>
      </div>

      <section className="panel admin-card no-pad">
        {filtered.length === 0 ? (
          <div className="admin-empty">
            <span className="admin-empty-icon">
              <Package size={26} />
            </span>
            <h3>{products.length === 0 ? 'No products yet' : 'No products match that search'}</h3>
            <p>
              {products.length === 0
                ? 'Add your first product and it will appear on the storefront right away.'
                : 'Try a different keyword or reset the filters.'}
            </p>
            {products.length === 0 ? (
              <Link to="/admin/products/new" className="btn btn-dark">
                <Plus size={17} /> Add your first product
              </Link>
            ) : (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setQuery('')
                  setCat('all')
                }}
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table products-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Homepage</th>
                  <th className="ta-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="prod-cell">
                        <Link to={`/product/${p.id}`} target="_blank" rel="noreferrer" className="prod-thumb">
                          <img src={p.images[0]} alt="" />
                        </Link>
                        <div>
                          <strong>{p.name}</strong>
                          <small>{p.subtitle || '—'}</small>
                          {p.badge && <span className="mini-badge">{p.badge}</span>}
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="chip chip-static chip-small">{categoryLabel(p.category)}</span>
                    </td>
                    <td>
                      <div className="price-cell">
                        <strong>{money(p.price)}</strong>
                        {p.compareAtPrice > p.price && <s>{money(p.compareAtPrice)}</s>}
                      </div>
                    </td>
                    <td>
                      <span
                        className={classNames(
                          'stock-cell',
                          p.stock <= 0 ? 'out' : p.stock <= 5 ? 'low' : '',
                        )}
                      >
                        {p.stock <= 0 ? 'Sold out' : `${p.stock} in stock`}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={classNames('star-toggle', p.featured && 'on')}
                        onClick={() => toggleFeatured(p)}
                        disabled={featureBusy === p.id}
                        aria-pressed={p.featured}
                        title={p.featured ? 'Featured on the homepage' : 'Set as homepage feature'}
                      >
                        <Star size={16} fill={p.featured ? 'currentColor' : 'none'} />
                        <span>{featureBusy === p.id ? '…' : p.featured ? 'Featured' : 'Set'}</span>
                      </button>
                    </td>
                    <td>
                      <div className="row-actions">
                        <Link
                          to={`/admin/products/${p.id}/edit`}
                          className="icon-action"
                          aria-label={`Edit ${p.name}`}
                          title="Edit product"
                        >
                          <Pencil size={16} />
                        </Link>
                        <button
                          type="button"
                          className="icon-action danger"
                          onClick={() => setDeleting(p)}
                          aria-label={`Delete ${p.name}`}
                          title="Delete product"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleting)}
        danger
        busy={deleteBusy}
        title={`Delete "${deleting?.name}"?`}
        message="This removes the product from the storefront immediately. Past orders keep their own copy of the item, so order history is safe."
        confirmLabel="Delete product"
        onCancel={() => {
          if (!deleteBusy) setDeleting(null)
        }}
        onConfirm={confirmDelete}
      />
    </>
  )
}
