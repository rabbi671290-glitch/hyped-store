export type Category = 'men' | 'women' | 'unisex'

export interface Product {
  id: string
  name: string
  subtitle: string
  category: Category
  price: number
  compareAtPrice: number
  badge: string
  description: string
  details: string[]
  sizes: string[]
  images: string[]
  featured: boolean
  stock: number
  createdAt: string
}

export interface Settings {
  siteName: string
  tagline: string
  announcement: string
  heroEyebrow: string
  heroTitle: string
  heroDescription: string
  heroImage: string
  heroNote: string
  heroFooterNote: string
  currencySymbol: string
  accent: string
  email: string
  instagram: string
  footerText: string
  /** True while the starter admin / admin123 login is still active. */
  demoLogin?: boolean
}

export interface AdminSettings extends Settings {
  adminUsername: string
}

export interface CartItem {
  productId: string
  name: string
  image: string
  size: string
  qty: number
  price: number
}

export interface OrderItem {
  productId: string
  name: string
  image: string
  size: string
  qty: number
  price: number
}

export type OrderStatus = 'new' | 'packed' | 'shipped' | 'delivered' | 'cancelled'

export interface Order {
  id: string
  number: string
  customer: { name: string; phone: string; address: string; note: string }
  items: OrderItem[]
  subtotal: number
  shipping: number
  total: number
  status: OrderStatus
  createdAt: string
}

export interface Subscriber {
  email: string
  createdAt: string
}

export interface BootstrapResponse {
  settings: Settings
  products: Product[]
}

export interface User {
  username: string
}

export interface AdminStats {
  revenue: number
  orderCount: number
  activeOrderCount: number
  productCount: number
  subscriberCount: number
  avgOrderValue: number
  ordersByStatus: Record<OrderStatus, number>
  last7: { date: string; label: string; revenue: number }[]
  topProducts: { productId: string; name: string; image: string; qty: number; revenue: number }[]
  lowStock: { id: string; name: string; stock: number; image: string }[]
  recentOrders: Order[]
  subscribers: Subscriber[]
}
