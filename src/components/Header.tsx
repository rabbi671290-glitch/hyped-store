import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { ArrowUpRight, LayoutDashboard, Menu, Search, ShoppingBag, X } from 'lucide-react'
import { useShop } from '../lib/shop'
import { classNames } from '../lib/format'
import { Logo } from './Logo'
import { SearchModal } from './SearchModal'

const LINKS = [
  { key: 'new', label: 'New', to: '/store?sort=new' },
  { key: 'home', label: 'Home', to: '/' },
  { key: 'men', label: 'Men', to: '/men' },
  { key: 'women', label: 'Women', to: '/women' },
  { key: 'store', label: 'Store', to: '/store' },
  { key: 'more', label: 'More', to: '/#studio' },
]

function activeKey(pathname: string, search: string, hash: string): string {
  if (pathname === '/') return hash === '#studio' ? 'more' : 'home'
  if (pathname === '/men') return 'men'
  if (pathname === '/women') return 'women'
  if (pathname === '/store') {
    return new URLSearchParams(search).get('sort') === 'new' ? 'new' : 'store'
  }
  return ''
}

export function Header({ overlay = false }: { overlay?: boolean }) {
  const { settings, cartCount, setCartOpen, user } = useShop()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const name = settings?.siteName || 'Hyped!'
  const active = activeKey(location.pathname, location.search, location.hash)

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname, location.search, location.hash])

  useEffect(() => {
    if (!menuOpen) return
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  return (
    <>
      <header className={classNames('topbar', overlay ? 'topbar-overlay' : 'topbar-solid')}>
        <Logo name={name} light={overlay} />

        <nav className="nav-pill" aria-label="Primary">
          {LINKS.map((l) => (
            <Link key={l.key} to={l.to} className={active === l.key ? 'active' : ''}>
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="top-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setSearchOpen(true)}
            aria-label="Search products"
          >
            <Search size={18} />
          </button>
          <button
            type="button"
            className="icon-btn cart-btn"
            onClick={() => setCartOpen(true)}
            aria-label={`Open bag, ${cartCount} item${cartCount === 1 ? '' : 's'}`}
          >
            <ShoppingBag size={18} />
            {cartCount > 0 && <span className="cart-count">{cartCount}</span>}
          </button>
          {user ? (
            <Link to="/admin" className="login-btn workspace-btn">
              <span className="online-dot" /> Workspace
            </Link>
          ) : (
            <Link to="/admin/login" className="login-btn">
              Log in
            </Link>
          )}
          <button
            type="button"
            className="icon-btn menu-btn"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
        </div>
      </header>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />

      {menuOpen &&
        createPortal(
          <div className="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu">
            <div className="mobile-menu-head">
              <Logo name={name} light onClick={() => setMenuOpen(false)} />
              <button
                type="button"
                className="icon-btn"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
              >
                <X size={22} />
              </button>
            </div>
            <nav className="mobile-nav" aria-label="Mobile">
              {LINKS.map((l, i) => (
                <Link
                  key={l.key}
                  to={l.to}
                  onClick={() => setMenuOpen(false)}
                  className={active === l.key ? 'active' : ''}
                  style={{ animationDelay: `${i * 40}ms` }}
                >
                  <span className="mobile-nav-index">0{i + 1}</span>
                  {l.label}
                  <ArrowUpRight size={22} />
                </Link>
              ))}
            </nav>
            <div className="mobile-menu-foot">
              <button
                type="button"
                className="btn btn-light"
                onClick={() => {
                  setMenuOpen(false)
                  setCartOpen(true)
                }}
              >
                <ShoppingBag size={17} /> Bag ({cartCount})
              </button>
              <Link
                to={user ? '/admin' : '/admin/login'}
                className="btn btn-ghost"
                onClick={() => setMenuOpen(false)}
              >
                <LayoutDashboard size={17} /> {user ? 'Workspace' : 'Admin log in'}
              </Link>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
