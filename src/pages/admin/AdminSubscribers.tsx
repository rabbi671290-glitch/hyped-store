import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Download, Mail, Trash2 } from 'lucide-react'
import { api } from '../../lib/api'
import { useShop } from '../../lib/shop'
import { formatDate } from '../../lib/format'
import type { Subscriber } from '../../lib/types'
import { ConfirmDialog } from '../../components/admin/ConfirmDialog'

export default function AdminSubscribers() {
  const { toast } = useShop()
  const [subs, setSubs] = useState<Subscriber[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [removing, setRemoving] = useState<Subscriber | null>(null)
  const [busy, setBusy] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api<{ subscribers: Subscriber[] }>('/api/admin/subscribers')
      setSubs(data.subscribers)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load subscribers.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load, reloadKey])

  async function confirmRemove() {
    if (!removing) return
    setBusy(true)
    try {
      await api(`/api/admin/subscribers/${encodeURIComponent(removing.email)}`, { method: 'DELETE' })
      setSubs((prev) => prev.filter((s) => s.email !== removing.email))
      toast(`${removing.email} removed from the list.`, 'success')
      setRemoving(null)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not remove the subscriber.', 'error')
    } finally {
      setBusy(false)
    }
  }

  function exportCsv() {
    if (subs.length === 0) return
    const escape = (v: string) => `"${v.replace(/"/g, '""')}"`
    const csv = ['email,subscribed_at']
      .concat(subs.map((s) => `${escape(s.email)},${s.createdAt}`))
      .join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `subscribers-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    toast(`${subs.length} subscriber${subs.length === 1 ? '' : 's'} exported.`, 'success')
  }

  return (
    <>
      <header className="admin-top">
        <div>
          <span className="eyebrow">Newsletter</span>
          <h1>Subscribers</h1>
          <p>People who asked to hear about the next drop first. Export the list any time.</p>
        </div>
        <div className="admin-top-actions">
          <button
            type="button"
            className="btn btn-outline"
            onClick={exportCsv}
            disabled={subs.length === 0}
          >
            <Download size={16} /> Export CSV
          </button>
        </div>
      </header>

      {error && (
        <div className="admin-alert error" role="alert">
          <AlertTriangle size={17} />
          <span>{error}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setReloadKey((k) => k + 1)}>
            Retry
          </button>
        </div>
      )}

      <section className="panel admin-card no-pad">
        {loading && subs.length === 0 ? (
          <div className="admin-loading-pad">Loading subscribers…</div>
        ) : subs.length === 0 ? (
          <div className="admin-empty">
            <span className="admin-empty-icon">
              <Mail size={26} />
            </span>
            <h3>No subscribers yet</h3>
            <p>
              When visitors sign up to the newsletter on the storefront — from the hero or the
              bottom banner — they appear here.
            </p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Email address</th>
                  <th>Subscribed</th>
                  <th className="ta-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {subs.map((s) => (
                  <tr key={s.email}>
                    <td>
                      <div className="sub-cell">
                        <span className="sub-avatar">
                          <Mail size={15} />
                        </span>
                        <strong>{s.email}</strong>
                      </div>
                    </td>
                    <td className="cell-muted">{formatDate(s.createdAt)}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-action danger"
                          onClick={() => setRemoving(s)}
                          aria-label={`Remove ${s.email}`}
                          title="Remove subscriber"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(removing)}
        danger
        busy={busy}
        title="Remove this subscriber?"
        message={`${removing?.email || ''} will no longer receive newsletter updates from you. They can always subscribe again on the storefront.`}
        confirmLabel="Remove"
        onCancel={() => {
          if (!busy) setRemoving(null)
        }}
        onConfirm={confirmRemove}
      />
    </>
  )
}
