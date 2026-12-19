import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react'
import { api } from '../../lib/api'
import { useShop } from '../../lib/shop'
import { BrandMark } from '../../components/Logo'

export default function AdminLogin() {
  const { user, setUser, settings, authChecked, toast } = useShop()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from || '/admin'

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    document.title = `Admin login — ${settings?.siteName || 'Hyped!'}`
  }, [settings?.siteName])

  if (authChecked && user) return <Navigate to={from} replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const res = await api<{ user: { username: string } }>('/api/auth/login', {
        method: 'POST',
        body: { username: username.trim() || 'admin', password },
      })
      setUser(res.user)
      toast(`Welcome back, ${res.user.username}.`, 'success')
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-art">
        <div className="login-art-bg" style={{ backgroundImage: 'url(/images/hero.jpg)' }} />
        <div className="login-art-shade" />
        <div className="login-art-top">
          <Link to="/" className="brand brand-light">
            <BrandMark size={36} />
            <span className="brand-name">{settings?.siteName || 'Hyped!'}</span>
          </Link>
          <span className="login-art-chip">Admin workspace</span>
        </div>
        <div className="login-art-copy">
          <span className="eyebrow light">Private access</span>
          <h2>Run the whole store from one quiet room.</h2>
          <p>
            Products, images, orders and your site name — everything you change here updates on
            the storefront immediately.
          </p>
        </div>
        <div className="login-art-foot">
          <Link to="/">
            <ArrowLeft size={15} /> Back to storefront
          </Link>
        </div>
      </div>

      <div className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <span className="eyebrow">Welcome back</span>
          <h1>Sign in to workspace</h1>
          <p className="login-sub">
            Use your admin credentials to manage {settings?.siteName || 'your store'}.
          </p>

          <label className="field">
            <span>Username</span>
            <div className="input-icon">
              <User size={17} />
              <input
                className="input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                placeholder="admin"
                autoFocus
              />
            </div>
          </label>

          <label className="field">
            <span>Password</span>
            <div className="input-icon">
              <Lock size={17} />
              <input
                className="input"
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="••••••••"
                required
              />
              <button
                type="button"
                className="input-eye"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? 'Hide password' : 'Show password'}
              >
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>

          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-accent btn-block btn-lg" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'} {!busy && <ArrowRight size={17} />}
          </button>

          {settings?.demoLogin && (
            <div className="login-hint">
              <ShieldCheck size={17} />
              <div>
                <strong>Default demo login</strong>
                <span>
                  Username <code>admin</code> · Password <code>admin123</code> — change it in
                  Settings after your first sign-in.
                </span>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  )
}
