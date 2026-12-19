import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react'
import { useShop } from '../lib/shop'
import { classNames } from '../lib/format'

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    updateQty,
    removeFromCart,
    cartSubtotal,
    cartCount,
    money,
  } = useShop()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (!cartOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCartOpen(false)
    }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [cartOpen, setCartOpen])

  useEffect(() => {
    setCartOpen(false)
  }, [location.pathname, location.search, setCartOpen])

  if (location.pathname.startsWith('/admin')) return null

  const remaining = Math.max(0, 150 - cartSubtotal)
  const progress = Math.min(100, (cartSubtotal / 150) * 100)

  return createPortal(
    <>
      <div
        className={classNames('drawer-overlay', cartOpen && 'show')}
        onClick={() => setCartOpen(false)}
      />
      <aside className={classNames('drawer', cartOpen && 'open')} aria-label="Shopping bag">
        <div className="drawer-head">
          <div>
            <span className="eyebrow">Your bag</span>
            <h3>
              {cartCount > 0 ? `${cartCount} item${cartCount === 1 ? '' : 's'}` : 'Empty for now'}
            </h3>
          </div>
          <button
            type="button"
            className="drawer-close"
            onClick={() => setCartOpen(false)}
            aria-label="Close bag"
          >
            <X size={20} />
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="drawer-empty">
            <span className="drawer-empty-icon">
              <ShoppingBag size={26} />
            </span>
            <h4>Your bag is feeling light</h4>
            <p>Heavyweight essentials are waiting. Find something worth keeping.</p>
            <button
              type="button"
              className="btn btn-accent"
              onClick={() => {
                setCartOpen(false)
                navigate('/store')
              }}
            >
              Start shopping <ArrowRight size={17} />
            </button>
          </div>
        ) : (
          <>
            <div className="drawer-body">
              {cart.map((item) => (
                <div className="cart-item" key={`${item.productId}::${item.size}`}>
                  <button
                    type="button"
                    className="cart-thumb"
                    onClick={() => {
                      setCartOpen(false)
                      navigate(`/product/${item.productId}`)
                    }}
                    aria-label={`View ${item.name}`}
                  >
                    <img src={item.image} alt="" />
                  </button>
                  <div className="cart-info">
                    <div className="cart-info-top">
                      <div>
                        <strong>{item.name}</strong>
                        <small>
                          Size {item.size} · {money(item.price)} each
                        </small>
                      </div>
                      <button
                        type="button"
                        className="cart-remove"
                        onClick={() => removeFromCart(item.productId, item.size)}
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="cart-info-bottom">
                      <div className="qty qty-sm">
                        <button
                          type="button"
                          onClick={() => updateQty(item.productId, item.size, item.qty - 1)}
                          aria-label="Decrease quantity"
                        >
                          <Minus size={13} />
                        </button>
                        <span>{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateQty(item.productId, item.size, item.qty + 1)}
                          aria-label="Increase quantity"
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                      <strong className="cart-line-price">{money(item.price * item.qty)}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="drawer-foot">
              {remaining > 0 ? (
                <div className="ship-note">
                  <span>
                    <Truck size={15} /> Add <strong>{money(remaining)}</strong> more for free shipping
                  </span>
                  <span className="ship-bar">
                    <span style={{ width: `${progress}%` }} />
                  </span>
                </div>
              ) : (
                <div className="ship-note unlocked">
                  <Truck size={15} /> Free shipping unlocked
                </div>
              )}
              <div className="subtotal-row">
                <span>Subtotal</span>
                <strong>{money(cartSubtotal)}</strong>
              </div>
              <p className="drawer-hint">Shipping and taxes are calculated at checkout.</p>
              <button
                type="button"
                className="checkout-btn"
                onClick={() => {
                  setCartOpen(false)
                  navigate('/checkout')
                }}
              >
                Go to checkout <ArrowRight size={18} />
              </button>
              <button type="button" className="continue-btn" onClick={() => setCartOpen(false)}>
                Continue shopping
              </button>
            </div>
          </>
        )}
      </aside>
    </>,
    document.body,
  )
}
