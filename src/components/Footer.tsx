import { Link } from 'react-router-dom'
import { useShop } from '../lib/shop'
import { Logo } from './Logo'

export function Footer() {
  const { settings } = useShop()
  const name = settings?.siteName || 'Hyped!'
  const year = new Date().getFullYear()
  const instaHandle = (settings?.instagram || '').replace(/^@/, '')
  const email = settings?.email || 'hello@hyped.studio'

  return (
    <footer className="footer">
      <div className="footer-top">
        <div className="footer-brand">
          <Logo name={name} light size={38} />
          <p>{settings?.footerText}</p>
          <a className="footer-email" href={`mailto:${email}`}>
            {email}
          </a>
        </div>
        <div className="footer-cols">
          <div>
            <h4>Shop</h4>
            <Link to="/store?sort=new">New arrivals</Link>
            <Link to="/men">Men</Link>
            <Link to="/women">Women</Link>
            <Link to="/store">All products</Link>
          </div>
          <div>
            <h4>Studio</h4>
            <Link to="/#studio">Our story</Link>
            <Link to="/store">Drop 04</Link>
            {instaHandle && (
              <a href={`https://instagram.com/${instaHandle}`} target="_blank" rel="noreferrer">
                Instagram
              </a>
            )}
            <a href={`mailto:${email}`}>Contact</a>
          </div>
          <div>
            <h4>Help</h4>
            <Link to="/checkout">Checkout</Link>
            <Link to="/store">Shipping &amp; returns</Link>
            <Link to="/admin/login">Admin workspace</Link>
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <span>
          © {year} {name}. All rights reserved.
        </span>
        <span>{settings?.heroFooterNote}</span>
        {settings?.instagram && <span>{settings.instagram}</span>}
      </div>
    </footer>
  )
}
