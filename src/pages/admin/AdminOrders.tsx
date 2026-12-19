import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertTriangle, ChevronDown, MapPin, Phone, Search, ShoppingBag, StickyNote } from 'lucide-react'
import { api } from '../../lib/api'
import { useShop } from '../../lib/shop'
import { classNames, formatDate, relativeDate } from '../../lib/format'
import { ORDER_STATUSES, STATUS_META } from '../../lib/orderStatus'
import type { Order, OrderStatus } from '../../lib/types'

type Filter = 'all' | OrderStatus

export default function AdminOrders() {
  const { money, toast } = useShop()
  const [searchParams] = useSearchParams()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState<string | null>(searchParams.get('order'))
  const [updating, setUpdating] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api<{ orders: Order[] }>('/api/admin/orders')
      setOrders(data.orders)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load orders.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load, reloadKey])

  const counts = useMemo(() => {
    const base: Record<Filter, number> = {
      all: orders.length,
      new: 0,
      packed: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    }
    for (const o of orders) base[o.status] += 1
    return base
  }, [orders])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return orders
      .filter((o) => filter === 'all' || o.status === filter)
      .filter(
        (o) =>
          !q ||
          `${o.number} ${o.customer.name} ${o.customer.phone} ${o.customer.address}`
            .toLowerCase()
            .includes(q),
      )
  }, [orders, filter, query])

  async function changeStatus(order: Order, status: OrderStatus) {
    if (status === order.status) return
    setUpdating(order.id)
    try {
      await api(`/api/admin/orders/${order.id}`, { method: 'PATCH', body: { status } })
      setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status } : o)))
      toast(`${order.number} marked as ${STATUS_META[status].label.toLowerCase()}.`, 'success')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update order status.', 'error')
    } finally {
      setUpdating(null)
    }
  }

  return (
    <>
      <header className="admin-top">
        <div>
          <span className="eyebrow">Fulfilment</span>
          <h1>Orders</h1>
          <p>
            {orders.length} order{orders.length === 1 ? '' : 's'} in total. Update the status as
            each parcel moves — customers see the latest state in your workspace.
          </p>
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

      <div className="admin-toolbar">
        <div className="admin-search">
          <Search size={17} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by order number, customer, phone or address…"
            aria-label="Search orders"
          />
        </div>
        <div className="chips" role="group" aria-label="Filter orders by status">
          {(['all', ...ORDER_STATUSES] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              className={classNames('chip', filter === f && 'on')}
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
            >
              {f === 'all' ? 'All' : STATUS_META[f].label}
              <span className="chip-count">{counts[f]}</span>
            </button>
          ))}
        </div>
      </div>

      {loading && orders.length === 0 ? (
        <div className="panel skeleton skeleton-lg" />
      ) : filtered.length === 0 ? (
        <div className="panel admin-empty">
          <span className="admin-empty-icon">
            <ShoppingBag size={26} />
          </span>
          <h3>{orders.length === 0 ? 'No orders yet' : 'No orders match this view'}</h3>
          <p>
            {orders.length === 0
              ? 'When a customer completes checkout, their order lands here automatically.'
              : 'Try another status filter or clear the search.'}
          </p>
          {orders.length > 0 && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setFilter('all')
                setQuery('')
              }}
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="order-list">
          {filtered.map((o) => {
            const open = expanded === o.id
            const itemCount = o.items.reduce((sum, i) => sum + i.qty, 0)
            return (
              <article className={classNames('order-card', open && 'open')} key={o.id}>
                <div className="order-summary">
                  <button
                    type="button"
                    className="order-toggle"
                    onClick={() => setExpanded(open ? null : o.id)}
                    aria-expanded={open}
                    aria-label={`${open ? 'Collapse' : 'Expand'} order ${o.number}`}
                  >
                    <ChevronDown size={18} />
                  </button>

                  <div className="order-main">
                    <div className="order-title-row">
                      <strong className="order-number">{o.number}</strong>
                      <span className="order-date" title={formatDate(o.createdAt, true)}>
                        {relativeDate(o.createdAt)}
                      </span>
                    </div>
                    <div className="order-customer">
                      {o.customer.name} · {o.customer.phone}
                    </div>
                    <div className="order-thumbs">
                      {o.items.slice(0, 4).map((it, idx) => (
                        <img
                          key={`${it.productId}-${idx}`}
                          src={it.image}
                          alt=""
                          title={`${it.name} · ${it.size} × ${it.qty}`}
                        />
                      ))}
                      <span>
                        {itemCount} item{itemCount === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>

                  <div className="order-total">
                    <span>Total</span>
                    <strong>{money(o.total)}</strong>
                  </div>

                  <div className="order-status">
                    <select
                      className={`status-select status-${o.status}`}
                      value={o.status}
                      onChange={(e) => changeStatus(o, e.target.value as OrderStatus)}
                      disabled={updating === o.id}
                      aria-label={`Update status for ${o.number}`}
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_META[s].label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {open && (
                  <div className="order-detail">
                    <div className="order-detail-grid">
                      <div className="order-detail-block">
                        <h4>Deliver to</h4>
                        <p className="order-address">
                          <strong>{o.customer.name}</strong>
                          <span>
                            <Phone size={14} /> {o.customer.phone}
                          </span>
                          <span>
                            <MapPin size={14} /> {o.customer.address}
                          </span>
                        </p>
                        {o.customer.note && (
                          <p className="order-note">
                            <StickyNote size={14} /> <strong>Note:</strong> {o.customer.note}
                          </p>
                        )}
                        <p className="order-placed">Placed {formatDate(o.createdAt, true)}</p>
                      </div>

                      <div className="order-detail-block">
                        <h4>Items</h4>
                        <div className="order-items">
                          {o.items.map((it, idx) => (
                            <div className="order-item" key={`${it.productId}-${idx}`}>
                              <img src={it.image} alt="" />
                              <div>
                                <strong>{it.name}</strong>
                                <small>
                                  Size {it.size} · Qty {it.qty} · {money(it.price)} each
                                </small>
                              </div>
                              <span>{money(it.price * it.qty)}</span>
                            </div>
                          ))}
                        </div>
                        <div className="order-totals">
                          <span>
                            Subtotal <strong>{money(o.subtotal)}</strong>
                          </span>
                          <span>
                            Shipping <strong>{o.shipping === 0 ? 'Free' : money(o.shipping)}</strong>
                          </span>
                          <span className="order-totals-grand">
                            Total <strong>{money(o.total)}</strong>
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </>
  )
}
