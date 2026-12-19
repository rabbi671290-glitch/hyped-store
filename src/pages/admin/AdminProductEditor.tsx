import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ExternalLink,
  ImagePlus,
  Loader2,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import { useShop } from '../../lib/shop'
import { api } from '../../lib/api'
import { IMAGE_ACCEPT, uploadImageFile } from '../../lib/image'
import { categoryLabel, classNames } from '../../lib/format'
import type { Category, Product } from '../../lib/types'
import { ConfirmDialog } from '../../components/admin/ConfirmDialog'

const SIZE_PRESETS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'One Size']
const MAX_IMAGES = 8
const IMAGE_URL_RE = /^(https?:\/\/|\/(?:uploads|images)\/)/i

interface Draft {
  name: string
  subtitle: string
  category: Category
  price: string
  compareAtPrice: string
  stock: string
  badge: string
  description: string
  detailsText: string
  sizes: string[]
  images: string[]
  featured: boolean
}

function toDraft(p: Product): Draft {
  return {
    name: p.name,
    subtitle: p.subtitle || '',
    category: p.category,
    price: String(p.price),
    compareAtPrice: p.compareAtPrice ? String(p.compareAtPrice) : '',
    stock: String(p.stock),
    badge: p.badge || '',
    description: p.description || '',
    detailsText: (p.details || []).join('\n'),
    sizes: [...p.sizes],
    images: [...p.images],
    featured: p.featured,
  }
}

function emptyDraft(): Draft {
  return {
    name: '',
    subtitle: '',
    category: 'unisex',
    price: '',
    compareAtPrice: '',
    stock: '10',
    badge: '',
    description: '',
    detailsText: '',
    sizes: ['S', 'M', 'L', 'XL'],
    images: [],
    featured: false,
  }
}

export default function AdminProductEditor() {
  const { id } = useParams()
  const editing = Boolean(id)
  const { products, settings, money, refresh, toast } = useShop()
  const navigate = useNavigate()
  const existing = editing ? products.find((p) => p.id === id) : undefined

  const [draft, setDraft] = useState<Draft>(() => (existing ? toDraft(existing) : emptyDraft()))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [customSize, setCustomSize] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const currency = settings?.currencySymbol || '$'
  const customSizes = draft.sizes.filter((s) => !SIZE_PRESETS.includes(s))

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }))
  }

  function toggleSize(size: string) {
    setDraft((d) => {
      if (d.sizes.includes(size)) return { ...d, sizes: d.sizes.filter((s) => s !== size) }
      if (d.sizes.length >= 12) {
        toast('You can add up to 12 sizes per product.', 'error')
        return d
      }
      return { ...d, sizes: [...d.sizes, size] }
    })
  }

  function addCustomSize() {
    const size = customSize.trim().slice(0, 20)
    if (!size) return
    if (draft.sizes.includes(size)) {
      toast('That size is already added.', 'error')
      return
    }
    if (draft.sizes.length >= 12) {
      toast('You can add up to 12 sizes per product.', 'error')
      return
    }
    setDraft((d) => ({ ...d, sizes: [...d.sizes, size] }))
    setCustomSize('')
  }

  function removeImage(index: number) {
    setDraft((d) => ({ ...d, images: d.images.filter((_, i) => i !== index) }))
  }

  function makeCover(index: number) {
    setDraft((d) => {
      if (index <= 0 || index >= d.images.length) return d
      const next = [...d.images]
      const [picked] = next.splice(index, 1)
      return { ...d, images: [picked, ...next] }
    })
  }

  async function handleFiles(fileList: FileList | File[] | null) {
    if (!fileList || fileList.length === 0) return
    const room = Math.max(0, MAX_IMAGES - draft.images.length)
    if (room === 0) {
      toast(`You can add up to ${MAX_IMAGES} images per product.`, 'error')
      return
    }
    const files = Array.from(fileList).slice(0, room)
    setUploading(true)
    const added: string[] = []
    try {
      for (let i = 0; i < files.length; i += 1) {
        setUploadProgress(`${i + 1}/${files.length}`)
        try {
          const url = await uploadImageFile(files[i], 1400, 0.82)
          if (!added.includes(url)) added.push(url)
        } catch (err) {
          toast(
            `${files[i].name}: ${err instanceof Error ? err.message : 'upload failed'}`,
            'error',
          )
        }
      }
      if (added.length > 0) {
        setDraft((d) => ({
          ...d,
          images: [...d.images, ...added.filter((u) => !d.images.includes(u))].slice(0, MAX_IMAGES),
        }))
        toast(`${added.length} image${added.length === 1 ? '' : 's'} uploaded.`, 'success')
      }
    } finally {
      setUploading(false)
      setUploadProgress('')
    }
  }

  function addImageUrl() {
    const url = imageUrl.trim()
    if (!IMAGE_URL_RE.test(url)) {
      toast('Paste a full image URL starting with https://', 'error')
      return
    }
    if (draft.images.includes(url)) {
      toast('That image is already added.', 'error')
      return
    }
    if (draft.images.length >= MAX_IMAGES) {
      toast(`You can add up to ${MAX_IMAGES} images per product.`, 'error')
      return
    }
    setDraft((d) => ({ ...d, images: [...d.images, url] }))
    setImageUrl('')
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const fail = (message: string) => {
      setError(message)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    if (draft.name.trim().length < 2) return fail('Product name is required (at least 2 characters).')
    if (draft.price === '' || !Number.isFinite(Number(draft.price)) || Number(draft.price) < 0) {
      return fail('Enter a valid price (0 or more).')
    }
    if (draft.sizes.length === 0) return fail('Choose at least one size.')
    if (draft.images.length === 0) return fail('Add at least one product image.')

    const body = {
      name: draft.name,
      subtitle: draft.subtitle,
      category: draft.category,
      price: Number(draft.price),
      compareAtPrice: Number(draft.compareAtPrice || 0),
      stock: Number(draft.stock || 0),
      badge: draft.badge,
      description: draft.description,
      details: draft.detailsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      sizes: draft.sizes,
      images: draft.images,
      featured: draft.featured,
    }

    setSaving(true)
    try {
      if (editing && id) {
        await api(`/api/admin/products/${id}`, { method: 'PUT', body })
      } else {
        await api('/api/admin/products', { method: 'POST', body })
      }
      await refresh()
      toast(
        editing
          ? 'Product updated — the storefront is live with your changes.'
          : 'Product published — it is now live on the storefront.',
        'success',
      )
      navigate('/admin/products')
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Could not save the product. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!id) return
    setDeleteBusy(true)
    try {
      await api(`/api/admin/products/${id}`, { method: 'DELETE' })
      await refresh()
      toast(`"${existing?.name || 'Product'}" was deleted.`, 'success')
      navigate('/admin/products')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete the product.', 'error')
      setDeleting(false)
    } finally {
      setDeleteBusy(false)
    }
  }

  const saveLabel = editing ? 'Save changes' : 'Publish product'

  return (
    <>
      <header className="admin-top editor-top">
        <div>
          <Link to="/admin/products" className="back-inline">
            <ArrowLeft size={15} /> All products
          </Link>
          <h1>{editing ? 'Edit product' : 'Add product'}</h1>
          <p>
            {editing
              ? 'Update the details below — changes go live when you save.'
              : 'Fill in the basics, add images and sizes, then publish it to the storefront.'}
          </p>
        </div>
        <div className="admin-top-actions">
          {editing && existing && (
            <Link
              to={`/product/${existing.id}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-outline"
            >
              <ExternalLink size={16} /> View live
            </Link>
          )}
          {(!editing || existing) && (
            <button
              type="submit"
              form="product-form"
              className="btn btn-accent"
              disabled={saving || uploading}
              title={uploading ? 'Wait for the image upload to finish' : undefined}
            >
              {saving ? (
                <Loader2 size={17} className="spin" />
              ) : uploading ? (
                <Loader2 size={17} className="spin" />
              ) : (
                <Check size={17} />
              )}
              {saving ? 'Saving…' : uploading ? 'Uploading…' : saveLabel}
            </button>
          )}
        </div>
      </header>

      {editing && !existing ? (
        <div className="panel admin-empty">
          <span className="admin-empty-icon">
            <AlertTriangle size={26} />
          </span>
          <h3>Product not found</h3>
          <p>It may have been deleted in another tab. Head back to the product list.</p>
          <Link to="/admin/products" className="btn btn-dark">
            Back to products
          </Link>
        </div>
      ) : (
        <form id="product-form" className="editor-form" onSubmit={save} noValidate>
          {error && (
            <div className="admin-alert error" role="alert">
              <AlertTriangle size={17} />
              <span>{error}</span>
            </div>
          )}

          <div className="editor-grid">
            <div className="editor-main">
              <section className="panel admin-card">
                <div className="card-head">
                  <div>
                    <h3>Product details</h3>
                    <p>The name and story customers see on the storefront.</p>
                  </div>
                </div>
                <div className="form-stack">
                  <label className="field">
                    <span>
                      Product name <em>*</em>
                    </span>
                    <input
                      className="input"
                      value={draft.name}
                      onChange={(e) => set('name', e.target.value)}
                      placeholder="e.g. Wounds Within Orange Hoodie"
                      maxLength={90}
                      required
                    />
                  </label>
                  <label className="field">
                    <span>Subtitle</span>
                    <input
                      className="input"
                      value={draft.subtitle}
                      onChange={(e) => set('subtitle', e.target.value)}
                      placeholder="e.g. Heavyweight 480gsm fleece · garment dyed"
                      maxLength={120}
                    />
                  </label>
                  <div className="form-row two">
                    <label className="field">
                      <span>Category</span>
                      <select
                        className="input"
                        value={draft.category}
                        onChange={(e) => set('category', e.target.value as Category)}
                      >
                        <option value="unisex">Unisex</option>
                        <option value="men">Men</option>
                        <option value="women">Women</option>
                      </select>
                    </label>
                    <label className="field">
                      <span>
                        Badge <em>optional</em>
                      </span>
                      <input
                        className="input"
                        value={draft.badge}
                        onChange={(e) => set('badge', e.target.value)}
                        placeholder="New, Best seller, Limited…"
                        maxLength={30}
                      />
                    </label>
                  </div>
                  <label className="field">
                    <span>Description</span>
                    <textarea
                      className="input"
                      rows={5}
                      value={draft.description}
                      onChange={(e) => set('description', e.target.value)}
                      placeholder="Tell customers what makes this piece worth keeping."
                      maxLength={3000}
                    />
                    <small className="field-hint">{draft.description.length}/3000 characters</small>
                  </label>
                </div>
              </section>

              <section className="panel admin-card">
                <div className="card-head">
                  <div>
                    <h3>Pricing &amp; stock</h3>
                    <p>
                      A compare-at price above the price shows a sale strike-through on the store.
                    </p>
                  </div>
                </div>
                <div className="form-row three">
                  <label className="field">
                    <span>
                      Price ({currency}) <em>*</em>
                    </span>
                    <input
                      className="input"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={draft.price}
                      onChange={(e) => set('price', e.target.value)}
                      placeholder="0.00"
                      required
                    />
                  </label>
                  <label className="field">
                    <span>Compare-at price</span>
                    <input
                      className="input"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={draft.compareAtPrice}
                      onChange={(e) => set('compareAtPrice', e.target.value)}
                      placeholder="0"
                    />
                  </label>
                  <label className="field">
                    <span>Stock quantity</span>
                    <input
                      className="input"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      value={draft.stock}
                      onChange={(e) => set('stock', e.target.value)}
                      placeholder="0"
                    />
                  </label>
                </div>
                <p className="field-hint">
                  Stock reaches 0 → the product shows as sold out and can&apos;t be added to the bag.
                </p>
              </section>

              <section className="panel admin-card">
                <div className="card-head">
                  <div>
                    <h3>Highlights</h3>
                    <p>Short bullet points shown on the product page. One per line.</p>
                  </div>
                </div>
                <label className="field">
                  <span>Product highlights</span>
                  <textarea
                    className="input"
                    rows={5}
                    value={draft.detailsText}
                    onChange={(e) => set('detailsText', e.target.value)}
                    placeholder={
                      '480gsm heavyweight cotton fleece\nGarment dyed — expect unique fading\nBoxy oversized fit'
                    }
                  />
                </label>
              </section>
            </div>

            <aside className="editor-side">
              <section className="panel admin-card">
                <div className="card-head">
                  <div>
                    <h3>Images</h3>
                    <p>First image is the cover. Up to {MAX_IMAGES}.</p>
                  </div>
                  <span className="pill-soft">
                    {draft.images.length}/{MAX_IMAGES}
                  </span>
                </div>

                <div className="img-grid">
                  {draft.images.map((img, idx) => (
                    <div className={classNames('img-tile', idx === 0 && 'cover')} key={`${img}-${idx}`}>
                      <img src={img} alt={`Product image ${idx + 1}`} />
                      {idx === 0 && <span className="img-cover-tag">Cover</span>}
                      <div className="img-tile-actions">
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => makeCover(idx)}
                            aria-label="Make cover image"
                            title="Make cover"
                          >
                            <Star size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="danger"
                          onClick={() => removeImage(idx)}
                          aria-label={`Remove image ${idx + 1}`}
                          title="Remove image"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                  {draft.images.length < MAX_IMAGES && (
                    <button
                      type="button"
                      className="img-add"
                      onClick={() => fileRef.current?.click()}
                      disabled={uploading}
                    >
                      {uploading ? <Loader2 size={20} className="spin" /> : <ImagePlus size={20} />}
                      <span>{uploading ? `Uploading ${uploadProgress}` : 'Upload images'}</span>
                    </button>
                  )}
                </div>

                <input
                  ref={fileRef}
                  type="file"
                  accept={IMAGE_ACCEPT}
                  multiple
                  hidden
                  onChange={(e) => {
                    const files = e.target.files ? Array.from(e.target.files) : []
                    e.target.value = ''
                    void handleFiles(files)
                  }}
                />

                <div className="url-row">
                  <input
                    className="input"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="…or paste an image URL"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addImageUrl()
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={addImageUrl}
                    disabled={uploading}
                  >
                    Add URL
                  </button>
                </div>
                <p className="field-hint">JPG, PNG or WebP. Large photos are resized automatically.</p>
              </section>

              <section className="panel admin-card">
                <div className="card-head">
                  <div>
                    <h3>Sizes</h3>
                    <p>Pick presets or add your own. 12 max.</p>
                  </div>
                </div>
                <div className="size-presets">
                  {SIZE_PRESETS.map((s) => (
                    <button
                      type="button"
                      key={s}
                      className={classNames('size-chip', draft.sizes.includes(s) && 'on')}
                      onClick={() => toggleSize(s)}
                      aria-pressed={draft.sizes.includes(s)}
                    >
                      {draft.sizes.includes(s) && <Check size={13} />} {s}
                    </button>
                  ))}
                </div>
                {customSizes.length > 0 && (
                  <div className="custom-sizes">
                    {customSizes.map((s) => (
                      <span className="size-chip on custom" key={s}>
                        {s}
                        <button type="button" onClick={() => toggleSize(s)} aria-label={`Remove size ${s}`}>
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="url-row">
                  <input
                    className="input"
                    value={customSize}
                    onChange={(e) => setCustomSize(e.target.value)}
                    placeholder="Custom size, e.g. 32 or M/L"
                    maxLength={20}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addCustomSize()
                      }
                    }}
                  />
                  <button type="button" className="btn btn-outline btn-sm" onClick={addCustomSize}>
                    Add
                  </button>
                </div>
                {draft.sizes.length === 0 && (
                  <p className="field-hint danger-text">Choose at least one size.</p>
                )}
              </section>

              <section className="panel admin-card">
                <div className="feature-toggle-row">
                  <div>
                    <strong>Feature on homepage</strong>
                    <small>Shown in the hero card. Only one product can be featured at a time.</small>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={draft.featured}
                    aria-label="Feature on homepage"
                    className={classNames('switch', draft.featured && 'on')}
                    onClick={() => set('featured', !draft.featured)}
                  >
                    <span />
                  </button>
                </div>
              </section>

              <section className="panel admin-card">
                <div className="card-head">
                  <div>
                    <h3>Card preview</h3>
                    <p>How it looks in the product grid.</p>
                  </div>
                </div>
                <div className="preview-pcard">
                  <div className="preview-pcard-media">
                    {draft.images[0] ? <img src={draft.images[0]} alt="" /> : <span>No image yet</span>}
                    {draft.badge && <span className="pcard-badge">{draft.badge}</span>}
                  </div>
                  <div className="preview-pcard-info">
                    <div>
                      <small>{categoryLabel(draft.category)}</small>
                      <strong>{draft.name || 'Product name'}</strong>
                    </div>
                    <span>{money(Number(draft.price) || 0)}</span>
                  </div>
                </div>
              </section>
            </aside>
          </div>

          <div className="editor-foot">
            {editing && existing ? (
              <button
                type="button"
                className="btn btn-outline btn-danger-outline"
                onClick={() => setDeleting(true)}
              >
                <Trash2 size={16} /> Delete product
              </button>
            ) : (
              <span />
            )}
            <div className="editor-foot-actions">
              <Link to="/admin/products" className="btn btn-outline">
                Cancel
              </Link>
              <button type="submit" className="btn btn-accent" disabled={saving}>
                {saving ? 'Saving…' : saveLabel}
              </button>
            </div>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={deleting}
        danger
        busy={deleteBusy}
        title={`Delete "${existing?.name || 'this product'}"?`}
        message="This removes the product from the storefront immediately. Past orders keep their own copy of the item."
        confirmLabel="Delete product"
        onCancel={() => {
          if (!deleteBusy) setDeleting(false)
        }}
        onConfirm={confirmDelete}
      />
    </>
  )
}
