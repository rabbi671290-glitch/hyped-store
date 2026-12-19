import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { api } from './api'
import { formatMoney, FREE_SHIPPING_THRESHOLD } from './format'
import type { BootstrapResponse, CartItem, Product, Settings, User } from './types'

const CART_KEY = 'hyped.cart.v2'

type ToastTone = 'default' | 'success' | 'error'

interface ToastItem {
  id: number
  message: string
  tone: ToastTone
}

interface ShopValue {
  settings: Settings | null
  products: Product[]
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  applySettings: (s: Settings) => void
  user: User | null
  authChecked: boolean
  setUser: (u: User | null) => void
  money: (n: number) => string
  cart: CartItem[]
  cartCount: number
  cartSubtotal: number
  cartOpen: boolean
  setCartOpen: (open: boolean) => void
  addToCart: (p: Product, size: string, qty?: number, openDrawer?: boolean) => void
  updateQty: (productId: string, size: string, qty: number) => void
  removeFromCart: (productId: string, size: string) => void
  clearCart: () => void
  toast: (message: string, tone?: ToastTone) => void
}

const ShopContext = createContext<ShopValue | null>(null)

function readCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (i) =>
        i &&
        typeof i.productId === 'string' &&
        typeof i.size === 'string' &&
        typeof i.qty === 'number' &&
        i.qty > 0,
    )
  } catch {
    return []
  }
}

export function ShopProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [cart, setCart] = useState<CartItem[]>(readCart)
  const [cartOpen, setCartOpen] = useState(false)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const toastId = useRef(0)

  const refresh = useCallback(async () => {
    try {
      const data = await api<BootstrapResponse>('/api/bootstrap')
      setSettings(data.settings)
      setProducts(data.products)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reach the store server.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
    api<{ user: User | null }>('/api/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => setUser(null))
      .finally(() => setAuthChecked(true))
  }, [refresh])

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart))
    } catch {
      /* storage unavailable — cart still works for this session */
    }
  }, [cart])

  useEffect(() => {
    if (!settings) return
    document.documentElement.style.setProperty('--accent', settings.accent)
    document.title = `${settings.siteName} — Streetwear Studio`
  }, [settings])

  const applySettings = useCallback((s: Settings) => setSettings(s), [])

  // Keep the saved bag in step with the live catalogue: drop products/sizes that
  // are gone or sold out, refresh prices and names, and cap quantities at stock.
  useEffect(() => {
    if (loading || error) return
    setCart((prev) => {
      let changed = false
      const next: CartItem[] = []
      for (const item of prev) {
        const product = products.find((p) => p.id === item.productId)
        const qty = product ? Math.min(item.qty, product.stock, 20) : 0
        if (!product || qty <= 0 || !product.sizes.includes(item.size)) {
          changed = true
          continue
        }
        if (qty !== item.qty) changed = true
        next.push({
          ...item,
          qty,
          name: product.name,
          image: product.images[0],
          price: product.price,
        })
      }
      if (!changed) {
        const same =
          next.length === prev.length &&
          next.every(
            (n, i) =>
              n.qty === prev[i].qty &&
              n.price === prev[i].price &&
              n.name === prev[i].name &&
              n.image === prev[i].image,
          )
        return same ? prev : next
      }
      return next
    })
  }, [products, loading, error])

  const toast = useCallback((message: string, tone: ToastTone = 'default') => {
    toastId.current += 1
    const id = toastId.current
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3400)
  }, [])

  const money = useCallback(
    (n: number) => formatMoney(n, settings?.currencySymbol || '$'),
    [settings?.currencySymbol],
  )

  const addToCart = useCallback(
    (p: Product, size: string, qty = 1, openDrawer = false) => {
      if (p.stock <= 0) {
        toast(`${p.name} is sold out.`, 'error')
        return
      }
      const existing = cart.find((i) => i.productId === p.id && i.size === size)
      const nextQty = (existing?.qty || 0) + qty
      if (nextQty > p.stock) {
        toast(`Only ${p.stock} left of ${p.name} in size ${size}.`, 'error')
        return
      }
      if (nextQty > 20) {
        toast('You can order up to 20 units per size.', 'error')
        return
      }
      setCart((prev) => {
        const match = prev.find((i) => i.productId === p.id && i.size === size)
        if (match) {
          return prev.map((i) =>
            i.productId === p.id && i.size === size
              ? { ...i, qty: (match.qty || 0) + qty, price: p.price, name: p.name, image: p.images[0] }
              : i,
          )
        }
        return [
          ...prev,
          { productId: p.id, name: p.name, image: p.images[0], size, qty, price: p.price },
        ]
      })
      toast(`${p.name} (${size}) added to your bag.`, 'success')
      if (openDrawer) setCartOpen(true)
    },
    [cart, toast],
  )

  const updateQty = useCallback(
    (productId: string, size: string, qty: number) => {
      setCart((prev) => {
        if (qty <= 0) return prev.filter((i) => !(i.productId === productId && i.size === size))
        const product = products.find((p) => p.id === productId)
        const max = Math.min(20, product ? product.stock : 20)
        if (max <= 0) return prev.filter((i) => !(i.productId === productId && i.size === size))
        return prev.map((i) =>
          i.productId === productId && i.size === size ? { ...i, qty: Math.min(max, qty) } : i,
        )
      })
    },
    [products],
  )

  const removeFromCart = useCallback((productId: string, size: string) => {
    setCart((prev) => prev.filter((i) => !(i.productId === productId && i.size === size)))
  }, [])

  const clearCart = useCallback(() => setCart([]), [])

  const cartCount = useMemo(() => cart.reduce((sum, i) => sum + i.qty, 0), [cart])
  const cartSubtotal = useMemo(
    () => Math.round(cart.reduce((sum, i) => sum + i.price * i.qty, 0) * 100) / 100,
    [cart],
  )

  const value = useMemo<ShopValue>(
    () => ({
      settings,
      products,
      loading,
      error,
      refresh,
      applySettings,
      user,
      authChecked,
      setUser,
      money,
      cart,
      cartCount,
      cartSubtotal,
      cartOpen,
      setCartOpen,
      addToCart,
      updateQty,
      removeFromCart,
      clearCart,
      toast,
    }),
    [
      settings,
      products,
      loading,
      error,
      refresh,
      applySettings,
      user,
      authChecked,
      money,
      cart,
      cartCount,
      cartSubtotal,
      cartOpen,
      addToCart,
      updateQty,
      removeFromCart,
      clearCart,
      toast,
    ],
  )

  return (
    <ShopContext.Provider value={value}>
      {children}
      <div className="toasts" aria-live="polite" aria-atomic="true">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
            <span className="toast-dot" />
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ShopContext.Provider>
  )
}

export function useShop(): ShopValue {
  const ctx = useContext(ShopContext)
  if (!ctx) throw new Error('useShop must be used inside <ShopProvider>')
  return ctx
}

export { FREE_SHIPPING_THRESHOLD }
