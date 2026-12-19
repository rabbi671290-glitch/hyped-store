import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RotateCcw,
  Save,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { api } from '../../lib/api'
import { useShop } from '../../lib/shop'
import { classNames } from '../../lib/format'
import type { AdminSettings as AdminSettingsType, Settings } from '../../lib/types'
import { ImageField } from '../../components/admin/ImageField'

const ACCENT_PRESETS = ['#f4581f', '#ff3d00', '#e11d48', '#7c3aed', '#2563eb', '#0f9d6b', '#111111']
const HEX_RE = /^#[0-9a-fA-F]{6}$/

function PreviewMark({ color }: { color: string }) {
  return (
    <span className="bp-mark" style={{ background: color }}>
      <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
        <path
          d="M8.5 7v18M23.5 7v18M8.5 16h7l7-5.5"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

export default function AdminSettings() {
  const { settings, applySettings, setUser, refresh, toast } = useShop()
  const [form, setForm] = useState<AdminSettingsType | null>(null)
  const [savedJson, setSavedJson] = useState('')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loadKey, setLoadKey] = useState(0)
  const [saving, setSaving] = useState(false)

  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [pwShow, setPwShow] = useState(false)
  const [pwSaving, setPwSaving] = useState(false)
  const [pwError, setPwError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    setLoadError(null)
    api<{ settings: AdminSettingsType }>('/api/admin/settings')
      .then((data) => {
        if (!alive) return
        setForm(data.settings)
        setSavedJson(JSON.stringify(data.settings))
      })
      .catch((err) => {
        if (alive) setLoadError(err instanceof Error ? err.message : 'Could not load settings.')
      })
    return () => {
      alive = false
    }
  }, [loadKey])

  function setField<K extends keyof AdminSettingsType>(key: K, value: AdminSettingsType[K]) {
    setForm((f) => (f ? { ...f, [key]: value } : f))
  }

  const dirty = form !== null && JSON.stringify(form) !== savedJson
  const validAccent = form && HEX_RE.test(form.accent) ? form.accent : '#f4581f'

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!form || saving) return
    if (!form.siteName.trim()) {
      toast('Site name cannot be empty.', 'error')
      return
    }
    if (!HEX_RE.test(form.accent)) {
      toast('Accent colour must be a hex value like #f4581f.', 'error')
      return
    }
    setSaving(true)
    try {
      const res = await api<{ settings: Settings; adminUsername: string }>('/api/admin/settings', {
        method: 'PUT',
        body: form,
      })
      const next: AdminSettingsType = { ...res.settings, adminUsername: res.adminUsername }
      applySettings(res.settings)
      setUser({ username: res.adminUsername })
      setForm(next)
      setSavedJson(JSON.stringify(next))
      toast('Settings saved — the storefront is updated live.', 'success')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save settings.', 'error')
    } finally {
      setSaving(false)
    }
  }

  function reset() {
    if (!dirty) return
    setForm(JSON.parse(savedJson) as AdminSettingsType)
    toast('Unsaved changes discarded.')
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault()
    setPwError(null)
    if (!pw.current || !pw.next) {
      setPwError('Fill in your current password and a new password.')
      return
    }
    if (pw.next.length < 6) {
      setPwError('New password must be at least 6 characters.')
      return
    }
    if (pw.next !== pw.confirm) {
      setPwError('New password and confirmation do not match.')
      return
    }
    setPwSaving(true)
    try {
      await api('/api/admin/password', {
        method: 'PUT',
        body: { currentPassword: pw.current, newPassword: pw.next },
      })
      setPw({ current: '', next: '', confirm: '' })
      setPwShow(false)
      void refresh()
      toast('Password updated. Use it the next time you sign in.', 'success')
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Could not update password.')
    } finally {
      setPwSaving(false)
    }
  }

  return (
    <>
      <header className="admin-top">
        <div>
          <span className="eyebrow">Store settings</span>
          <h1>Settings</h1>
          <p>
            Rename the site, rewrite the hero, swap images and change your login — everything here
            updates the live storefront as soon as you save.
          </p>
        </div>
        <div className="admin-top-actions">
          {dirty && <span className="dirty-chip">Unsaved changes</span>}
          <button type="submit" form="settings-form" className="btn btn-accent" disabled={!dirty || saving || !form}>
            {saving ? <Loader2 size={17} className="spin" /> : <Save size={17} />}
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </header>

      {loadError && (
        <div className="admin-alert error" role="alert">
          <AlertTriangle size={17} />
          <span>{loadError}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setLoadKey((k) => k + 1)}>
            Retry
          </button>
        </div>
      )}

      {!form ? (
        !loadError && (
          <div className="admin-loading">
            <div className="panel skeleton skeleton-lg" />
          </div>
        )
      ) : (
        <div className="settings-layout">
          <form id="settings-form" className="settings-main" onSubmit={save} noValidate>
            {dirty && (
              <div className="dirty-banner" role="status">
                <span className="dirty-dot" /> You have unsaved changes — save to push them live.
              </div>
            )}

            <section className="panel admin-card">
              <div className="card-head">
                <div>
                  <h3>Brand &amp; identity</h3>
                  <p>
                    The site name appears in the header, footer, browser tab, login screen and this
                    workspace.
                  </p>
                </div>
              </div>
              <div className="form-stack">
                <div className="form-row two">
                  <label className="field">
                    <span>
                      Site name <em>*</em>
                    </span>
                    <input
                      className="input"
                      value={form.siteName}
                      onChange={(e) => setField('siteName', e.target.value)}
                      placeholder="e.g. Hyped!"
                      maxLength={48}
                      required
                    />
                    <small className="field-hint">Shown everywhere the brand is mentioned.</small>
                  </label>
                  <label className="field">
                    <span>Tagline</span>
                    <input
                      className="input"
                      value={form.tagline}
                      onChange={(e) => setField('tagline', e.target.value)}
                      placeholder="A short line that sums up the store"
                      maxLength={160}
                    />
                    <small className="field-hint">Used in the hero and studio sections.</small>
                  </label>
                </div>

                <label className="field">
                  <span>Announcement bar</span>
                  <input
                    className="input"
                    value={form.announcement}
                    onChange={(e) => setField('announcement', e.target.value)}
                    placeholder="e.g. Drop 04 is live — free shipping over $150"
                    maxLength={200}
                  />
                  <small className="field-hint">Leave empty to hide the strip above the hero.</small>
                </label>

                <div className="form-row two">
                  <div className="field">
                    <span>
                      Accent colour <em>*</em>
                    </span>
                    <div className="accent-row">
                      <input
                        type="color"
                        className="color-input"
                        value={validAccent}
                        onChange={(e) => setField('accent', e.target.value)}
                        aria-label="Pick accent colour"
                      />
                      <input
                        className="input"
                        value={form.accent}
                        onChange={(e) => setField('accent', e.target.value.trim())}
                        placeholder="#f4581f"
                        maxLength={7}
                        aria-label="Accent colour hex value"
                      />
                      <div className="swatches">
                        {ACCENT_PRESETS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            className={classNames('swatch', form.accent.toLowerCase() === c && 'on')}
                            style={{ background: c }}
                            onClick={() => setField('accent', c)}
                            aria-label={`Use accent ${c}`}
                            aria-pressed={form.accent.toLowerCase() === c}
                          />
                        ))}
                      </div>
                    </div>
                    <small className="field-hint">
                      Drives buttons, badges, highlights and the announcement strip.
                    </small>
                  </div>

                  <label className="field">
                    <span>Currency symbol</span>
                    <input
                      className="input"
                      value={form.currencySymbol}
                      onChange={(e) => setField('currencySymbol', e.target.value)}
                      placeholder="$"
                      maxLength={4}
                    />
                    <small className="field-hint">Displayed before every price. Try ৳, € or £.</small>
                  </label>
                </div>
              </div>
            </section>

            <section className="panel admin-card">
              <div className="card-head">
                <div>
                  <h3>Hero section</h3>
                  <p>The first thing visitors read on the homepage — headline, copy and background image.</p>
                </div>
              </div>
              <div className="hero-fields">
                <div className="form-stack">
                  <label className="field">
                    <span>Eyebrow label</span>
                    <input
                      className="input"
                      value={form.heroEyebrow}
                      onChange={(e) => setField('heroEyebrow', e.target.value)}
                      placeholder="New drop · Winter 2026"
                      maxLength={70}
                    />
                  </label>
                  <label className="field">
                    <span>Hero title</span>
                    <input
                      className="input"
                      value={form.heroTitle}
                      onChange={(e) => setField('heroTitle', e.target.value)}
                      placeholder="Wounds Within Orange Hoodie"
                      maxLength={90}
                    />
                  </label>
                  <label className="field">
                    <span>Hero description</span>
                    <textarea
                      className="input"
                      rows={3}
                      value={form.heroDescription}
                      onChange={(e) => setField('heroDescription', e.target.value)}
                      placeholder="One or two sentences under the headline."
                      maxLength={360}
                    />
                  </label>
                  <label className="field">
                    <span>Small note under the newsletter form</span>
                    <textarea
                      className="input"
                      rows={3}
                      value={form.heroNote}
                      onChange={(e) => setField('heroNote', e.target.value)}
                      placeholder="A playful line above the product thumbnails."
                      maxLength={360}
                    />
                  </label>
                </div>
                <div className="hero-image-col">
                  <ImageField
                    label="Hero background image"
                    value={form.heroImage}
                    onChange={(url) => setField('heroImage', url)}
                    hint="Portrait or square looks best. Sits behind the hero copy and feature card."
                    tall
                    maxDim={1800}
                    required
                  />
                </div>
              </div>
              <div className="form-row two hero-foot-fields">
                <label className="field">
                  <span>Hero footer note</span>
                  <input
                    className="input"
                    value={form.heroFooterNote}
                    onChange={(e) => setField('heroFooterNote', e.target.value)}
                    placeholder="e.g. Designed in Dhaka · Worn everywhere"
                    maxLength={140}
                  />
                  <small className="field-hint">Shown at the bottom of the hero and in the footer.</small>
                </label>
              </div>
            </section>

            <section className="panel admin-card">
              <div className="card-head">
                <div>
                  <h3>Contact &amp; footer</h3>
                  <p>How customers reach you and the short paragraph beside the footer logo.</p>
                </div>
              </div>
              <div className="form-row two">
                <label className="field">
                  <span>Contact email</span>
                  <input
                    className="input"
                    type="email"
                    value={form.email}
                    onChange={(e) => setField('email', e.target.value)}
                    placeholder="hello@yourstore.com"
                    maxLength={120}
                  />
                </label>
                <label className="field">
                  <span>Instagram handle</span>
                  <input
                    className="input"
                    value={form.instagram}
                    onChange={(e) => setField('instagram', e.target.value)}
                    placeholder="@yourstore"
                    maxLength={90}
                  />
                </label>
              </div>
              <label className="field stacked-top">
                <span>Footer paragraph</span>
                <textarea
                  className="input"
                  rows={3}
                  value={form.footerText}
                  onChange={(e) => setField('footerText', e.target.value)}
                  placeholder="Describe the studio in a sentence or two."
                  maxLength={320}
                />
              </label>
            </section>

            <section className="panel admin-card">
              <div className="card-head">
                <div>
                  <h3>Admin account</h3>
                  <p>Your sign-in username. Changing it keeps you signed in here.</p>
                </div>
              </div>
              <div className="form-row two">
                <label className="field">
                  <span>
                    Admin username <em>*</em>
                  </span>
                  <div className="input-icon">
                    <UserRound size={17} />
                    <input
                      className="input"
                      value={form.adminUsername}
                      onChange={(e) => setField('adminUsername', e.target.value)}
                      placeholder="admin"
                      maxLength={32}
                      autoComplete="username"
                      required
                    />
                  </div>
                  <small className="field-hint">3–32 characters: letters, numbers, dots, dashes or underscores.</small>
                </label>
              </div>
            </section>

            <div className="editor-foot">
              <button
                type="button"
                className="btn btn-outline"
                onClick={reset}
                disabled={!dirty || saving}
              >
                <RotateCcw size={15} /> Reset changes
              </button>
              <div className="editor-foot-actions">
                <button type="submit" className="btn btn-accent" disabled={!dirty || saving}>
                  {saving ? <Loader2 size={17} className="spin" /> : <Save size={17} />}
                  {saving ? 'Saving…' : dirty ? 'Save changes' : 'All changes saved'}
                </button>
              </div>
            </div>
          </form>

          <aside className="settings-side">
            <div className="brand-preview">
              <div className="bp-head">
                <PreviewMark color={validAccent} />
                <strong>{form.siteName.trim() || 'Your store'}</strong>
                <span className="bp-nav">{form.siteName.length > 12 ? 'Store' : 'Shop'}</span>
                <span className="bp-cta" style={{ background: validAccent }}>
                  Add to cart
                </span>
              </div>
              <div
                className="bp-hero"
                style={{
                  backgroundImage: `url(${form.heroImage || '/images/hero.jpg'})`,
                  ['--accent' as string]: validAccent,
                } as CSSProperties}
              >
                <div className="bp-hero-shade" />
                <div className="bp-hero-copy">
                  <span className="bp-eyebrow" style={{ color: validAccent }}>
                    {form.heroEyebrow || 'New drop'}
                  </span>
                  <strong>{form.heroTitle || 'Your hero headline'}</strong>
                  <p>{form.tagline || form.heroDescription}</p>
                </div>
              </div>
              <p className="bp-caption">
                Live preview — updates as you type. Press <strong>Save changes</strong> to apply it
                to the storefront.
              </p>
            </div>

            <form className="panel admin-card password-card" onSubmit={changePassword} noValidate>
              <div className="card-head">
                <div>
                  <h3>
                    <KeyRound size={17} /> Change password
                  </h3>
                  <p>Use at least 6 characters. You stay signed in after changing it.</p>
                </div>
              </div>
              <div className="form-stack">
                <label className="field">
                  <span>Current password</span>
                  <input
                    className="input"
                    type={pwShow ? 'text' : 'password'}
                    value={pw.current}
                    onChange={(e) => setPw({ ...pw, current: e.target.value })}
                    autoComplete="current-password"
                    placeholder="••••••••"
                  />
                </label>
                <div className="form-row two">
                  <label className="field">
                    <span>New password</span>
                    <input
                      className="input"
                      type={pwShow ? 'text' : 'password'}
                      value={pw.next}
                      onChange={(e) => setPw({ ...pw, next: e.target.value })}
                      autoComplete="new-password"
                      placeholder="At least 6 characters"
                    />
                  </label>
                  <label className="field">
                    <span>Confirm new password</span>
                    <input
                      className="input"
                      type={pwShow ? 'text' : 'password'}
                      value={pw.confirm}
                      onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
                      autoComplete="new-password"
                      placeholder="Repeat it"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  className="pw-toggle"
                  onClick={() => setPwShow((s) => !s)}
                  aria-pressed={pwShow}
                >
                  {pwShow ? <EyeOff size={15} /> : <Eye size={15} />}
                  {pwShow ? 'Hide passwords' : 'Show passwords'}
                </button>
                {pwError && (
                  <div className="form-error" role="alert">
                    {pwError}
                  </div>
                )}
                <button type="submit" className="btn btn-dark btn-block" disabled={pwSaving}>
                  {pwSaving ? <Loader2 size={16} className="spin" /> : <ShieldCheck size={16} />}
                  {pwSaving ? 'Updating…' : 'Update password'}
                </button>
              </div>
            </form>

            <div className="settings-tip">
              <ShieldCheck size={17} />
              <p>
                <strong>Good to know:</strong> orders keep a snapshot of product names and prices,
                so editing or deleting a product never changes past orders.
                {settings?.demoLogin && (
                  <>
                    {' '}
                    The current password for this demo workspace is <code>admin123</code> until
                    you change it.
                  </>
                )}
              </p>
            </div>
          </aside>
        </div>
      )}
    </>
  )
}
