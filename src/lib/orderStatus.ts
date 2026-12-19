import type { OrderStatus } from './types'

export const ORDER_STATUSES: OrderStatus[] = ['new', 'packed', 'shipped', 'delivered', 'cancelled']

export const STATUS_META: Record<OrderStatus, { label: string }> = {
  new: { label: 'New' },
  packed: { label: 'Packed' },
  shipped: { label: 'Shipped' },
  delivered: { label: 'Delivered' },
  cancelled: { label: 'Cancelled' },
}
