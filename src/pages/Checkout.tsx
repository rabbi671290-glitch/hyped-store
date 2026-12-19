import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Lock, ShoppingBag, Truck } from 'lucide-react'
import { Header } from '../components/Header'
import { Footer } from '../components/Footer'
import { useShop } from '../lib/shop'
import { api } from '../lib/api'
import { formatMoney, FREE_SHIPPING_THRESHOLD, FLAT_SHIPPING } from '../lib/format'

interface PlacedOrder {
  number: string
  total: number
  subtotal: number
  shipping: number
  status: string
  createdAt: string
}

export default function Checkout() {
  const { cart, cartSubtotal, money, clearCart, refresh, toast, user } = useShop()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', phone: '', address: '', note: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [placed, setPlaced] = useState<PlacedOrder | null>(null)
  const [placedName, setPlacedName] = useState('')

  const shipping = cart.length === 0 ? 0 : cartSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING
  const total = Math.round((cartSubtotal + shipping) * 100) / 100

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!form.name.trim() || !form.phone.trim()) {
      setError('Please enter your full name and phone number.')
      return
    }
    if (form.address.trim().length < 8) {
      setError('Please enter a complete shipping address.')
      return
    }
    setSubmitting(true)
    try {
      const res = await api<{ order: PlacedOrder }>('/api/orders', {
        method: 'POST',
        body: {
          customer: form,
          items: cart.map((i) => ({ productId: i.productId, size: i.size, qty: i.qty })),
        },
      })
      setPlacedName(form.name.trim().split(/\s+/)[0])
      setPlaced(res.order)
      clearCart()
      void refresh()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not place your order. Please try again.')
      void refresh()
    } finally {
      setSubmitting(false)
    }
  }

  if (placed) {
    return (
      <div className="site">
        <Header />
        <main className="page">
          <section className="success-panel">
            <span className="success-icon">
              <Check size={30} />
            </span>
            <span className="eyebrow">Order confirmed</span>
            <h1>Thank you, {placedName}.</h1>
            <p>
              Your order <strong>{placed.number}</strong> is in. We&apos;ll call you to confirm
              delivery and pack it within 1–2 business days.
            </p>
            <div className="success-summary">
              <div>
                <span>Subtotal</span>
                <strong>{formatMoney(placed.subtotal)}</strong>
              </div>
              <div>
                <span>Shipping</span>
                <strong>{placed.shipping === 0 ? 'Free' : formatMoney(placed.shipping)}</strong>
              </div>
              <div className="success-total">
                <span>Total</span>
                <strong>{formatMoney(placed.total)}</strong>
              </div>
            </div>
            <div className="success-actions">
              <Link to="/store" className="btn btn-dark">
                Continue shopping <ArrowRight size={17} />
              </Link>
              {!user && (
                <Link to="/admin/login" className="btn btn-outline">
                  Staff login
                </Link>
              )}
            </div>
          </section>
        </main>
        <Footer />
      </div>
    )
  }

  if (cart.length === 0) {
    return (
      <div className="site">
        <Header />
        <main className="page">
          <div className="empty-state checkout-empty">
            <span className="drawer-empty-icon">
              <ShoppingBag size={26} />
            </span>
            <h3>Your bag is empty</h3>
            <p>Add a few pieces to your bag and they will show up here, ready for checkout.</p>
            <Link to="/store" className="btn btn-dark">
              Browse the store <ArrowRight size={17} />
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="site">
      <Header />
      <main className="page">
        <div className="checkout-head">
          <span className="eyebrow">Secure checkout</span>
          <h1>Almost yours.</h1>
          <p>
            Enter your delivery details below. No online payment is taken — we confirm every order
            by phone before dispatch.
          </p>
        </div>

        <form className="checkout-grid" onSubmit={handleSubmit} noValidate>
          <section className="panel checkout-form">
            <h2>
              <span className="step-num">1</span> Delivery details
            </h2>
            <div className="form-row two">
              <label className="field">
                <span>Full name</span>
                <input
                  className="input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Ayesha Rahman"
                  autoComplete="name"
                  required
                />
              </label>
              <label className="field">
                <span>Phone number</span>
                <input
                  className="input"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="e.g. +880 17 0000 0000"
                  autoComplete="tel"
                  inputMode="tel"
                  required
                />
              </label>
            </div>
            <label className="field">
              <span>Shipping address</span>
              <textarea
                className="input"
                rows={3}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="House, road, area, city, postcode, country"
                autoComplete="street-address"
                required
              />
            </label>
            <label className="field">
              <span>
                Order note <em>optional</em>
              </span>
              <textarea
                className="input"
                rows={2}
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="Delivery instructions, gift note, preferred time…"
              />
            </label>

            <div className="pay-note">
              <Lock size={16} />
              <span>
                <strong>Pay on delivery / dispatch.</strong> This store does not collect card
                details online.
              </span>
            </div>

            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}

            <div className="checkout-actions">
              <Link to="/store" className="back-link">
                <ArrowLeft size={15} /> Continue shopping
              </Link>
              <button type="submit" className="btn btn-dark btn-lg" disabled={submitting}>
                {submitting ? 'Placing order…' : `Place order · ${money(total)}`}
                {!submitting && <ArrowRight size={17} />}
              </button>
            </div>
          </section>

          <aside className="panel summary-panel">
            <h2>
              <span className="step-num">2</span> Your bag ({cart.reduce((s, i) => s + i.qty, 0)})
            </h2>
            <div className="summary-items">
              {cart.map((item) => (
                <div className="summary-item" key={`${item.productId}::${item.size}`}>
                  <img src={item.image} alt="" />
                  <div>
                    <strong>{item.name}</strong>
                    <small>
                      Size {item.size} · Qty {item.qty}
                    </small>
                  </div>
                  <span>{money(item.price * item.qty)}</span>
                </div>
              ))}
            </div>
            <div className="summary-rows">
              <div>
                <span>Subtotal</span>
                <strong>{money(cartSubtotal)}</strong>
              </div>
              <div>
                <span>Shipping</span>
                <strong>{shipping === 0 ? 'Free' : money(shipping)}</strong>
              </div>
              {shipping > 0 && (
                <div className="summary-hint">
                  <Truck size={14} /> Add{' '}
                  <strong>{money(FREE_SHIPPING_THRESHOLD - cartSubtotal)}</strong> more for free
                  shipping
                </div>
              )}
              <div className="summary-total">
                <span>Total</span>
                <strong>{money(total)}</strong>
              </div>
            </div>
          </aside>
        </form>
      </main>
      <Footer />
    </div>
  )
}
