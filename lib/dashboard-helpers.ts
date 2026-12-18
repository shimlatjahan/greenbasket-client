export const ORDER_STATUS_OPTIONS = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
] as const;

export type OrderStatus = (typeof ORDER_STATUS_OPTIONS)[number];

export interface OrderItemRecord {
  productId?: string;
  product?: { _id?: string; title?: string; name?: string; unit?: string } | string;
  title?: string;
  name?: string;
  quantity?: number;
  price?: number;
  unitPrice?: number;
}

export interface OrderRecord {
  _id?: string;
  id?: string;
  orderNumber?: string;
  user?: { _id?: string; name?: string; email?: string } | string;
  shippingAddress?: {
    fullName?: string;
    name?: string;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    postalCode?: string;
  };
  items?: OrderItemRecord[];
  subtotal?: number;
  deliveryFee?: number;
  totalAmount?: number;
  total?: number;
  paymentMethod?: string;
  paymentStatus?: string;
  status?: string;
  orderStatus?: string;
  note?: string;
  createdAt?: string;
}

export interface StoreRecord {
  _id?: string;
  id?: string;
  name?: string;
  slug?: string;
  location?: string;
  address?: string;
  city?: string;
  phone?: string;
  isActive?: boolean;
  isVerified?: boolean;
  owner?: { _id?: string; name?: string; email?: string } | string;
  manager?: { _id?: string; name?: string; email?: string } | string;
  createdAt?: string;
}

export interface UserRecord {
  _id?: string;
  id?: string;
  name?: string;
  email?: string;
  role?: string;
  image?: string | null;
  createdAt?: string;
}

export interface CategoryRecord {
  _id?: string;
  id?: string;
  name?: string;
  slug?: string;
  description?: string;
}

export function extractArray<T>(payload: unknown, keys: string[]): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    for (const key of keys) {
      if (Array.isArray(obj[key])) return obj[key] as T[];
    }
    if (obj.data) return extractArray<T>(obj.data, keys);
  }
  return [];
}

export function extractObject<T>(payload: unknown, keys: string[]): T | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;
  for (const key of keys) {
    if (obj[key] && typeof obj[key] === 'object' && !Array.isArray(obj[key])) {
      return obj[key] as T;
    }
  }
  if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
    const nested = extractObject<T>(obj.data, keys);
    if (nested) return nested;
    return obj.data as T;
  }
  return obj as T;
}

export function getRecordId(record: { _id?: string; id?: string }): string {
  return record._id || record.id || '';
}

export function formatDate(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getOrderStatus(order: OrderRecord): string {
  return (order.status || order.orderStatus || 'pending').toLowerCase();
}

export function getOrderTotal(order: OrderRecord): number {
  const raw = Number(order.totalAmount ?? order.total ?? 0);
  return Number.isFinite(raw) ? raw : 0;
}

export function getOrderStatusBadge(status?: string): string {
  const s = (status || 'pending').toLowerCase();
  const styles: Record<string, string> = {
    pending: 'bg-amber-100 text-amber-800',
    confirmed: 'bg-sky-100 text-sky-800',
    processing: 'bg-indigo-100 text-indigo-800',
    shipped: 'bg-purple-100 text-purple-800',
    delivered: 'bg-emerald-100 text-emerald-800',
    cancelled: 'bg-red-100 text-red-700',
  };
  return styles[s] || 'bg-gray-100 text-gray-700';
}

export function getPaymentStatusBadge(status?: string): string {
  const s = (status || 'pending').toLowerCase();
  const styles: Record<string, string> = {
    paid: 'bg-emerald-100 text-emerald-800',
    completed: 'bg-emerald-100 text-emerald-800',
    success: 'bg-emerald-100 text-emerald-800',
    unpaid: 'bg-amber-100 text-amber-800',
    pending: 'bg-amber-100 text-amber-800',
    failed: 'bg-red-100 text-red-700',
    cancelled: 'bg-red-100 text-red-700',
  };
  return styles[s] || 'bg-gray-100 text-gray-700';
}