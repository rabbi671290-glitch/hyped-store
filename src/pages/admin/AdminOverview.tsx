import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowUpRight,
  DollarSign,
  ExternalLink,
  Mail,
  Package,
  Plus,
  ShoppingBag,
  Star,
} from 'lucide-react'
import { api } from '../../lib/api'
import { useShop } from '../../lib/shop'
import { classNames, formatDate, relativeDate } from '../../lib/format'
import { ORDER_STATUSES, STATUS_META } from '../../lib/orderStatus'
import type { AdminStats, OrderStatus } from '../../lib/types'

function StatCard({
  icon,
  label,
  value,
  hint,
  accent = false,
}: {
  icon: ReactNode
  label: string
  value: string
  hint: string
  accent?: boolean
}) {
  return (
    <div className={classNames('stat-card', accent && 'accent')}>
      <div className="stat-top">
        <span className="stat-icon">{icon}</span>
        <span className="stat-label">{label}</span>
      </div>
      <strong className="stat-value">{value}</strong>
      <span className="stat-hint">{hint}</span>
    </div>
  )
}

export default function AdminOverview() {
  const { settings, user, money, products } = useShop()
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let alive = true
    setLoading(true)
    api<AdminStats>('/api/admin/stats')
      .then((data) => {
        if (!alive) return
        setStats(data)
        setError(null)
      })
      .catch((e) => {
        if (alive) setError(e instanceof Error ? e.message : 'Could not load store stats.')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [reloadKey])

  const maxDay = useMemo(
    () => (stats ? Math.max(...stats.last7.map((d) => d.revenue), 0) : 0),
    [stats],
  )
  const weekRevenue = useMemo(
    () => (stats ? stats.last7.reduce((sum, d) => sum + d.revenue, 0) : 0),
    [stats],
  )

  const statusClass = (status: OrderStatus) => `status-pill status-${status}`

  return (
    <>
      <header className="admin-top">
        <div>
          <span className="eyebrow">Overview</span>
          <h1>Welcome back, {user?.username || 'admin'}.</h1>
          <p>Here&apos;s what&apos;s moving at {settings?.siteName || 'your store'} today.</p>
        </div>
        <div className="admin-top-actions">
          <Link to="/" target="_blank" rel="noreferrer" className="btn btn-outline">
            <ExternalLink size={16} /> View store
          </Link>
          <Link to="/admin/products/new" className="btn btn-dark">
            <Plus size={17} /> Add product
          </Link>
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

      {!stats ? (
        <div className="admin-loading">
          {loading ? (
            <>
              <div className="stat-grid">
                {[0, 1, 2, 3].map((i) => (
                  <div className="stat-card skeleton" key={i} />
                ))}
              </div>
              <div className="panel skeleton skeleton-lg" />
            </>
          ) : null}
        </div>
      ) : (
        <>
          <div className="stat-grid">
            <StatCard
              icon={<DollarSign size={19} />}
              label="Total revenue"
              value={money(stats.revenue)}
              hint={`${stats.activeOrderCount} active order${stats.activeOrderCount === 1 ? '' : 's'}`}
              accent
            />
            <StatCard
              icon={<ShoppingBag size={19} />}
              label="Orders"
              value={String(stats.orderCount)}
              hint={`${stats.ordersByStatus.new} new · ${stats.ordersByStatus.shipped} in transit`}
            />
            <StatCard
              icon={<Package size={19} />}
              label="Products"
              value={String(stats.productCount)}
              hint={
                stats.lowStock.length > 0
                  ? `${stats.lowStock.length} running low on stock`
                  : 'Stock levels look healthy'
              }
            />
            <StatCard
              icon={<Mail size={19} />}
              label="Subscribers"
              value={String(stats.subscriberCount)}
              hint={`Avg. order ${money(stats.avgOrderValue)}`}
            />
          </div>

          <div className="admin-grid cols-2">
            <section className="panel admin-card">
              <div className="card-head">
                <div>
                  <h3>Revenue</h3>
                  <p>Last 7 days</p>
                </div>
                <span className="pill-soft">{money(weekRevenue)}</span>
              </div>
              <div className="bars" role="img" aria-label={`Revenue over the last 7 days: ${money(weekRevenue)}`}>
                {stats.last7.map((d) => {
                  const pct = maxDay > 0 ? Math.max(3, (d.revenue / maxDay) * 100) : 3
                  return (
                    <div className="bar-col" key={d.date} title={`${d.date} — ${money(d.revenue)}`}>
                      <div className="bar-track">
                        <div
                          className={classNames('bar-fill', d.revenue === 0 && 'zero')}
                          style={{ height: `${d.revenue === 0 ? 3 : pct}%` }}
                        >
                          {d.revenue > 0 && <span>{money(d.revenue)}</span>}
                        </div>
                      </div>
                      <span className="bar-label">{d.label}</span>
                    </div>
                  )
                })}
              </div>
            </section>

            <section className="panel admin-card">
              <div className="card-head">
                <div>
                  <h3>Orders by status</h3>
                  <p>Across the whole store</p>
                </div>
              </div>
              <div className="status-rows">
                {ORDER_STATUSES.map((status) => {
                  const count = stats.ordersByStatus[status] || 0
                  const pct = stats.orderCount ? (count / stats.orderCount) * 100 : 0
                  return (
                    <div className="status-row" key={status}>
                      <span className={`status-dot dot-${status}`} />
                      <span className="status-row-label">{STATUS_META[status].label}</span>
                      <span className="status-row-track">
                        <span
                          className={`status-row-fill dot-bg-${status}`}
                          style={{ width: `${Math.max(count ? 4 : 0, pct)}%` }}
                        />
                      </span>
                      <strong>{count}</strong>
                    </div>
                  )
                })}
              </div>
            </section>
          </div>

          <div className="admin-grid cols-2">
            <section className="panel admin-card">
              <div className="card-head">
                <div>
                  <h3>Recent orders</h3>
                  <p>Latest activity from checkout</p>
                </div>
                <Link to="/admin/orders" className="text-link">
                  View all <ArrowUpRight size={14} />
                </Link>
              </div>
              {stats.recentOrders.length === 0 ? (
                <p className="card-empty">No orders yet. Share your store link to get the first one.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table compact">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Customer</th>
                        <th>Total</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.recentOrders.map((o) => (
                        <tr key={o.id}>
                          <td>
                            <Link to={`/admin/orders?order=${o.id}`} className="order-number">
                              {o.number}
                            </Link>
                            <small className="cell-sub">{relativeDate(o.createdAt)}</small>
                          </td>
                          <td>
                            {o.customer.name}
                            <small className="cell-sub">{o.items.reduce((s, i) => s + i.qty, 0)} item(s)</small>
                          </td>
                          <td className="cell-strong">{money(o.total)}</td>
                          <td>
                            <span className={statusClass(o.status)}>{STATUS_META[o.status].label}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="panel admin-card">
              <div className="card-head">
                <div>
                  <h3>Best sellers</h3>
                  <p>By revenue on active orders</p>
                </div>
              </div>
              {stats.topProducts.length === 0 ? (
                <p className="card-empty">Top products will appear once orders start coming in.</p>
              ) : (
                <div className="top-list">
                  {stats.topProducts.map((p, i) => (
                    <div className="top-item" key={p.productId}>
                      <span className="top-rank">0{i + 1}</span>
                      <img src={p.image} alt="" />
                      <div className="top-info">
                        <strong>{p.name}</strong>
                        <small>{p.qty} sold</small>
                      </div>
                      <span className="top-revenue">{money(p.revenue)}</span>
                    </div>
                  ))}
                </div>
              )}

              {stats.lowStock.length > 0 && (
                <div className="low-stock-box">
                  <div className="low-stock-head">
                    <AlertTriangle size={16} /> Running low
                  </div>
                  {stats.lowStock.map((p) => (
                    <Link to={`/admin/products/${p.id}/edit`} key={p.id} className="low-stock-row">
                      <span>{p.name}</span>
                      <strong className={p.stock <= 0 ? 'text-danger' : ''}>
                        {p.stock <= 0 ? 'Sold out' : `${p.stock} left`}
                      </strong>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section className="panel admin-card">
            <div className="card-head">
              <div>
                <h3>Storefront checklist</h3>
                <p>A quick look at what customers see</p>
              </div>
              <Link to="/admin/settings" className="text-link">
                Edit store details <ArrowUpRight size={14} />
              </Link>
            </div>
            <div className="checklist">
              <div>
                <span className="checklist-icon">
                  <Star size={17} />
                </span>
                <div>
                  <strong>Homepage feature</strong>
                  <span>
                    {products.find((p) => p.featured)
                      ? `${products.find((p) => p.featured)?.name} is featured on the homepage right now.`
                      : 'No product is featured — the newest product is shown instead.'}
                  </span>
                </div>
                <Link to="/admin/products" className="btn btn-outline btn-sm">
                  Manage
                </Link>
              </div>
              <div>
                <span className="checklist-icon">
                  <Mail size={17} />
                </span>
                <div>
                  <strong>Newsletter</strong>
                  <span>{stats.subscriberCount} people are waiting for the next drop.</span>
                </div>
                <Link to="/admin/subscribers" className="btn btn-outline btn-sm">
                  View list
                </Link>
              </div>
              <div>
                <span className="checklist-icon">
                  <ShoppingBag size={17} />
                </span>
                <div>
                  <strong>Latest order</strong>
                  <span>
                    {stats.recentOrders[0]
                      ? `${stats.recentOrders[0].number} from ${stats.recentOrders[0].customer.name} · ${formatDate(stats.recentOrders[0].createdAt)}`
                      : 'No orders yet — your first one is on its way.'}
                  </span>
                </div>
                <Link to="/admin/orders" className="btn btn-outline btn-sm">
                  Orders
                </Link>
              </div>
            </div>
          </section>
        </>
      )}
    </>
  )
}
