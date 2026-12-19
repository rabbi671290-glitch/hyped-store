import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Mail,
  Package,
  Settings,
  ShoppingBag,
} from 'lucide-react'
import { useShop } from '../../lib/shop'
import { api } from '../../lib/api'
import { BrandMark } from '../../components/Logo'

const NAV = [
  { to: '/admin', end: true, label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/admin/subscribers', label: 'Subscribers', icon: Mail },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
]

function routeTitle(pathname: string): string {
  if (pathname === '/admin' || pathname === '/admin/') return 'Overview'
  if (pathname === '/admin/products/new') return 'Add product'
  if (/^\/admin\/products\/[^/]+\/edit$/.test(pathname)) return 'Edit product'
  if (pathname.startsWith('/admin/products')) return 'Products'
  if (pathname.startsWith('/admin/orders')) return 'Orders'
  if (pathname.startsWith('/admin/subscribers')) return 'Subscribers'
  if (pathname.startsWith('/admin/settings')) return 'Settings'
  return 'Workspace'
}

export default function AdminLayout() {
  const { settings, user, setUser, toast } = useShop()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const title = routeTitle(pathname)
  const navRef = useRef<HTMLElement>(null)

  useEffect(() => {
    document.title = `${title} · Admin — ${settings?.siteName || 'Hyped!'}`
  }, [title, settings?.siteName])

  // On small screens the workspace nav scrolls sideways — keep the active tab in view.
  useEffect(() => {
    const nav = navRef.current
    const active = nav?.querySelector<HTMLElement>('a.active')
    if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return
    const left = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2
    nav.scrollTo({ left: Math.max(0, left), behavior: 'smooth' })
  }, [pathname])

  async function handleLogout() {
    try {
      await api('/api/auth/logout', { method: 'POST' })
    } catch {
      /* session cookie will expire on its own */
    }
    setUser(null)
    toast('Signed out of the workspace.', 'success')
    navigate('/admin/login', { replace: true })
  }

  const initial = (user?.username || 'A').slice(0, 1).toUpperCase()

  return (
    <div className="admin">
      <aside className="admin-side">
        <div className="admin-brand-row">
          <Link to="/admin" className="admin-brand">
            <BrandMark size={34} />
            <span>
              <strong>{settings?.siteName || 'Hyped!'}</strong>
              <small>Admin workspace</small>
            </span>
          </Link>
        </div>

        <nav className="admin-nav" aria-label="Admin workspace" ref={navRef}>
          {NAV.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => (isActive ? 'active' : '')}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="admin-side-card">
          <span className="side-live">
            <span className="online-dot" /> Storefront is live
          </span>
          <p>Edits appear on the store the moment you save.</p>
          <Link to="/" target="_blank" rel="noreferrer">
            Open storefront <ExternalLink size={14} />
          </Link>
        </div>

        <div className="admin-side-foot">
          <span className="admin-avatar">{initial}</span>
          <div className="admin-user-info">
            <strong>{user?.username || 'admin'}</strong>
            <small>Store owner</small>
          </div>
          <button type="button" className="admin-logout" onClick={handleLogout} aria-label="Sign out">
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <Outlet />
      </div>
    </div>
  )
}
