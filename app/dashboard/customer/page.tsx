'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  ShoppingCart,
  ShoppingBag,
  Sparkles,
  Package,
  ArrowRight,
  User as UserIcon,
  RefreshCw,
  AlertCircle,
  Clock,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  CreditCard,
  MapPin,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import { useSession } from '@/lib/auth-client';
import { formatRoleLabel } from '@/lib/auth-helpers';
import { useCart } from '@/components/cart/CartContext';
import { apiFetch, formatBDT } from '@/lib/api';
import {
  extractArray,
  formatDate,
  getOrderStatus,
  getOrderStatusBadge,
  getOrderTotal,
  getPaymentStatusBadge,
  getRecordId,
  type OrderRecord,
} from '@/lib/dashboard-helpers';

// Verify this path matches your greenbasket-server customer orders route
const MY_ORDERS_ENDPOINT = '/orders/my-orders';
const ORDER_CANCEL_BASE = '/orders';

function CustomerDashboardContent() {
  const { data: session } = useSession();
  const { totalItems } = useCart();

  const user = session?.user;
  const userRole = (user as { role?: string } | undefined)?.role;
  const userImage = (user as { image?: string | null } | undefined)?.image || '';

  const [tab, setTab] = useState<'orders' | 'profile'>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(MY_ORDERS_ENDPOINT);
      setOrders(extractArray<OrderRecord>(res, ['orders', 'items']));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not load your orders. Check the orders endpoint on greenbasket-server.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleCancelOrder = async (orderId: string) => {
    if (!orderId) return;
    if (!window.confirm('Cancel this pending order?')) return;

    setCancellingId(orderId);
    try {
      await apiFetch(`${ORDER_CANCEL_BASE}/${orderId}/cancel`, {
        method: 'PATCH',
      });
      toast.success('Order cancelled.');
      loadOrders();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not cancel this order.'
      );
    } finally {
      setCancellingId(null);
    }
  };

  const activeCount = orders.filter((o) => {
    const s = getOrderStatus(o);
    return s !== 'delivered' && s !== 'cancelled';
  }).length;

  const deliveredCount = orders.filter(
    (o) => getOrderStatus(o) === 'delivered'
  ).length;

  const totalSpent = orders
    .filter((o) => getOrderStatus(o) !== 'cancelled')
    .reduce((sum, o) => sum + getOrderTotal(o), 0);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-emerald-100 bg-gradient-to-r from-emerald-50 to-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          {userImage ? (
            <img
              src={userImage}
              alt={user?.name || 'Customer'}
              referrerPolicy="no-referrer"
              className="h-14 w-14 rounded-full border-2 border-emerald-200 object-cover"
            />
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white">
              <UserIcon className="h-7 w-7" />
            </span>
          )}
          <div>
            <span className="inline-block rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
              {formatRoleLabel(userRole)}
            </span>
            <h1 className="mt-1 text-2xl font-bold text-gray-900">
              Welcome, {user?.name}
            </h1>
            <p className="text-sm text-gray-500">{user?.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/recipes"
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50"
          >
            <Sparkles className="h-4 w-4 text-emerald-600" />
            AI Assistant
          </Link>
          <Link
            href="/products"
            className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            Browse Shop
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
          <Package className="h-6 w-6 text-emerald-600" />
          <p className="mt-3 text-sm font-medium text-gray-500">Total Orders</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">
            {orders.length}
          </p>
        </div>
        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
          <Clock className="h-6 w-6 text-amber-500" />
          <p className="mt-3 text-sm font-medium text-gray-500">Active Orders</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{activeCount}</p>
        </div>
        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
          <CheckCircle2 className="h-6 w-6 text-emerald-600" />
          <p className="mt-3 text-sm font-medium text-gray-500">Total Spent</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {formatBDT(totalSpent)}
          </p>
        </div>
        <Link
          href="/cart"
          className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm transition hover:border-emerald-300 hover:shadow-md"
        >
          <ShoppingCart className="h-6 w-6 text-emerald-600" />
          <p className="mt-3 text-sm font-medium text-gray-500">
            Items in Cart ({deliveredCount} delivered)
          </p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{totalItems}</p>
        </Link>
      </div>

      <div className="flex gap-2 border-b border-gray-200">
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            tab === 'orders'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          My Orders ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('profile')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            tab === 'profile'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          Profile &amp; Shortcuts
        </button>
      </div>

      {tab === 'orders' ? (
        <div className="space-y-4">
          {error && (
            <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={loadOrders}
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-24 animate-pulse rounded-2xl bg-gray-200/70"
                />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center">
              <ShoppingBag className="mx-auto h-10 w-10 text-emerald-600" />
              <h2 className="mt-3 text-lg font-bold text-gray-900">
                No orders yet
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Start adding fresh groceries to your cart to place your first
                order.
              </p>
              <Link
                href="/products"
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Shop Now
              </Link>
            </div>
          ) : (
            orders.map((order, idx) => {
              const id = getRecordId(order) || String(idx);
              const status = getOrderStatus(order);
              const total = getOrderTotal(order);
              const isOpen = expandedId === id;
              const items = order.items || [];

              return (
                <div
                  key={id}
                  className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-gray-900">
                        Order #{order.orderNumber || id.slice(-6).toUpperCase()}
                      </p>
                      <p className="text-xs text-gray-500">
                        Placed on {formatDate(order.createdAt)} • {items.length}{' '}
                        {items.length === 1 ? 'item' : 'items'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${getOrderStatusBadge(
                          status
                        )}`}
                      >
                        {status}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${getPaymentStatusBadge(
                          order.paymentStatus
                        )}`}
                      >
                        {order.paymentStatus || 'pending'}
                      </span>
                      <span className="ml-1 text-base font-extrabold text-emerald-700">
                        {formatBDT(total)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? null : id)}
                        aria-label="Toggle order details"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 text-gray-600 hover:bg-gray-50"
                      >
                        {isOpen ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="space-y-4 border-t border-gray-100 bg-gray-50/60 p-5">
                      <div className="grid gap-4 text-xs text-gray-600 sm:grid-cols-2">
                        <div className="flex items-start gap-2">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                          <div>
                            <p className="font-semibold text-gray-900">
                              Delivery Address
                            </p>
                            <p>
                              {order.shippingAddress?.fullName ||
                                order.shippingAddress?.name ||
                                user?.name}
                            </p>
                            <p>
                              {order.shippingAddress?.address || '—'}
                              {order.shippingAddress?.city
                                ? `, ${order.shippingAddress.city}`
                                : ''}
                            </p>
                            {order.shippingAddress?.phone && (
                              <p>{order.shippingAddress.phone}</p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                          <div>
                            <p className="font-semibold text-gray-900">
                              Payment Method
                            </p>
                            <p className="uppercase">
                              {order.paymentMethod || 'cod'}
                            </p>
                            {order.note && (
                              <p className="mt-1 italic">Note: {order.note}</p>
                            )}
                          </div>
                        </div>
                      </div>

                      {items.length > 0 && (
                        <ul className="divide-y divide-gray-200/70 rounded-xl border border-gray-200 bg-white px-4">
                          {items.map((item, itemIdx) => {
                            const prodObj =
                              typeof item.product === 'object' &&
                              item.product !== null
                                ? item.product
                                : null;
                            const label =
                              item.title ||
                              item.name ||
                              prodObj?.title ||
                              prodObj?.name ||
                              'Grocery Item';
                            const qty = Number(item.quantity) || 1;
                            const price = Number(
                              item.price ?? item.unitPrice ?? 0
                            );

                            return (
                              <li
                                key={itemIdx}
                                className="flex items-center justify-between gap-2 py-2.5 text-sm"
                              >
                                <span className="text-gray-800">
                                  {label}{' '}
                                  <span className="text-xs text-gray-500">
                                    × {qty}
                                  </span>
                                </span>
                                <span className="font-semibold text-gray-900">
                                  {formatBDT(price * qty)}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      {status === 'pending' && getRecordId(order) && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={cancellingId === id}
                            onClick={() => handleCancelOrder(id)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white px-4 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                          >
                            {cancellingId === id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5" />
                            )}
                            Cancel Order
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-gray-900">Account Info</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-gray-500">Name</dt>
                <dd className="font-semibold text-gray-900">{user?.name}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-gray-500">Email</dt>
                <dd className="font-semibold text-gray-900">{user?.email}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-gray-500">Role</dt>
                <dd className="font-semibold text-emerald-700">
                  {formatRoleLabel(userRole)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-gray-900">Quick Links</h2>
            <div className="mt-4 flex flex-col gap-2.5 text-sm">
              <Link
                href="/products"
                className="flex items-center justify-between rounded-xl border border-gray-200 px-4 py-2.5 font-medium text-gray-800 hover:border-emerald-300 hover:bg-emerald-50"
              >
                <span>Browse Fresh Marketplace</span>
                <ArrowRight className="h-4 w-4 text-emerald-600" />
              </Link>
              <Link
                href="/cart"
                className="flex items-center justify-between rounded-xl border border-gray-200 px-4 py-2.5 font-medium text-gray-800 hover:border-emerald-300 hover:bg-emerald-50"
              >
                <span>Open My Cart ({totalItems})</span>
                <ArrowRight className="h-4 w-4 text-emerald-600" />
              </Link>
              <Link
                href="/recipes"
                className="flex items-center justify-between rounded-xl border border-gray-200 px-4 py-2.5 font-medium text-gray-800 hover:border-emerald-300 hover:bg-emerald-50"
              >
                <span>Ask Gemini AI Assistant</span>
                <ArrowRight className="h-4 w-4 text-emerald-600" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CustomerDashboardPage() {
  return (
    <ProtectedRoute allowedRoles={['customer']}>
      <CustomerDashboardContent />
    </ProtectedRoute>
  );
}