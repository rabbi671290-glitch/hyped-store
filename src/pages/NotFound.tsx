import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Header } from '../components/Header'
import { Footer } from '../components/Footer'

export default function NotFound({
  title = 'Page not found',
  message = 'The page you are looking for does not exist, or it has been moved somewhere quieter.',
}: {
  title?: string
  message?: string
}) {
  return (
    <div className="site">
      <Header />
      <main className="notfound">
        <span className="eyebrow">404 — Off the map</span>
        <h1>{title}</h1>
        <p>{message}</p>
        <div className="notfound-actions">
          <Link to="/" className="btn btn-dark">
            <ArrowLeft size={16} /> Back to home
          </Link>
          <Link to="/store" className="btn btn-outline">
            Browse the store <ArrowUpRight size={16} />
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  )
}
