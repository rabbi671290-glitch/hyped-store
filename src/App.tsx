import { useEffect, type ReactNode } from 'react'
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react'
import { ShopProvider, useShop } from './lib/shop'
import { BrandMark } from './components/Logo'
import { CartDrawer } from './components/CartDrawer'
import Home from './pages/Home'
import Store from './pages/Store'
import ProductPage from './pages/ProductPage'
import Checkout from './pages/Checkout'
import NotFound from './pages/NotFound'
import AdminLogin from './pages/admin/AdminLogin'
import AdminLayout from './pages/admin/AdminLayout'
import AdminOverview from './pages/admin/AdminOverview'
import AdminProducts from './pages/admin/AdminProducts'
import AdminProductEditor from './pages/admin/AdminProductEditor'
import AdminOrders from './pages/admin/AdminOrders'
import AdminSubscribers from './pages/admin/AdminSubscribers'
import AdminSettings from './pages/admin/AdminSettings'

function ScrollManager() {
  const { pathname, search, hash } = useLocation()

  useEffect(() => {
    if (pathname.startsWith('/admin')) return
    if (hash) {
      const id = decodeURIComponent(hash.slice(1))
      const timer = window.setTimeout(() => {
        const el = document.getElementById(id)
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 60)
      return () => window.clearTimeout(timer)
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [pathname, search, hash])

  return null
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, authChecked } = useShop()
  const location = useLocation()

  if (!authChecked) {
    return (
      <div className="boot-screen">
        <span className="boot-spinner">
          <Loader2 size={22} className="spin" />
        </span>
        <p>Checking your session…</p>
      </div>
    )
  }
  if (!user) {
    const from = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to="/admin/login" replace state={{ from }} />
  }
  return <>{children}</>
}

function Gate() {
  const { settings, loading, error, refresh } = useShop()

  if (loading && !settings) {
    return (
      <div className="boot-screen">
        <span className="boot-mark">
          <BrandMark size={52} />
        </span>
        <span className="boot-spinner">
          <Loader2 size={20} className="spin" />
        </span>
        <p>Loading the store…</p>
      </div>
    )
  }

  if (!settings) {
    return (
      <div className="boot-screen boot-error">
        <span className="boot-mark">
          <BrandMark size={52} />
        </span>
        <h1>We couldn&apos;t load the store</h1>
        <p>
          <AlertTriangle size={16} /> {error || 'The store server did not respond. Make sure the API is running.'}
        </p>
        <button type="button" className="btn btn-dark" onClick={() => void refresh()}>
          <RefreshCw size={16} /> Try again
        </button>
      </div>
    )
  }

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/store" element={<Store mode="store" />} />
      <Route path="/men" element={<Store mode="men" />} />
      <Route path="/women" element={<Store mode="women" />} />
      <Route path="/product/:id" element={<ProductPage />} />
      <Route path="/checkout" element={<Checkout />} />

      <Route path="/admin/login" element={<AdminLogin />} />
      <Route
        path="/admin"
        element={
          <RequireAdmin>
            <AdminLayout />
          </RequireAdmin>
        }
      >
        <Route index element={<AdminOverview />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="products/new" element={<AdminProductEditor />} />
        <Route path="products/:id/edit" element={<AdminProductEditor />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="subscribers" element={<AdminSubscribers />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ShopProvider>
        <ScrollManager />
        <Gate />
        <CartDrawer />
      </ShopProvider>
    </BrowserRouter>
  )
}
