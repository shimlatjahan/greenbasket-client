'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShoppingCart,
  ShoppingBag,
  Sparkles,
  Package,
  ArrowRight,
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
  UserCircle2,
  TrendingUp,
  Star,
} from 'lucide-react';
import { toast } from 'sonner';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import AdminProfileTab from '@/components/dashboard/AdminProfileTab';
import {
  MetricBarChart,
  StatusBreakdownChart,
  type MetricBarItem,
} from '@/components/dashboard/DashboardCharts';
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

const CUSTOMER_STATS_ENDPOINT = '/dashboard/customer';
const MY_ORDERS_ENDPOINT = '/orders/my-orders';
const ORDER_CANCEL_BASE = '/orders';

type CustomerTab = 'overview' | 'orders' | 'profile';

interface CustomerStatsOverview {
  totalOrders: number;
  totalSpent: number;
  reviewCount: number;
}

interface CustomerStatsPayload {
  overview: CustomerStatsOverview;
  ordersByStatus: Record<string, number>;
  recentOrders: Array<Record<string, unknown>>;
}

const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  stripe: 'Stripe (Card)',
  cod: 'Cash on Delivery',
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : {};
}

function readStr(value: unknown, key: string): string {
  const v = asRecord(value)[key];
  return typeof v === 'string' ? v : '';
}

function readNum(value: unknown, key: string): number {
  const v = asRecord(value)[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

function unwrapCustomerStats(raw: unknown): CustomerStatsPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const env = raw as {
    data?: Partial<CustomerStatsPayload>;
  } & Partial<CustomerStatsPayload>;
  const body = env.data && env.data.overview ? env.data : env;
  if (!body.overview) return null;

  const ov = body.overview;
  return {
    overview: {
      totalOrders: Number(ov.totalOrders ?? 0),
      totalSpent: Number(ov.totalSpent ?? 0),
      reviewCount: Number(ov.reviewCount ?? 0),
    },
    ordersByStatus:
      body.ordersByStatus && typeof body.ordersByStatus === 'object'
        ? body.ordersByStatus
        : {},
    recentOrders: Array.isArray(body.recentOrders) ? body.recentOrders : [],
  };
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-2xl border border-gray-200/80 bg-gray-100"
          />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-72 animate-pulse rounded-2xl border border-gray-200/80 bg-gray-100" />
        <div className="h-72 animate-pulse rounded-2xl border border-gray-200/80 bg-gray-100" />
      </div>
    </div>
  );
}

function CustomerDashboardContent() {
  const { data: session } = useSession();
  const { totalItems } = useCart();

  const user = session?.user;
  const userRole = (user as { role?: string } | undefined)?.role;
  const userImage =
    (user as { image?: string | null } | undefined)?.image || '';
  const hasValidAvatar =
    /^https?:\/\/\S+$/i.test(userImage.trim()) || userImage.startsWith('/');

  const [tab, setTab] = useState<CustomerTab>('overview');
  const [stats, setStats] = useState<CustomerStatsPayload | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);

    const [statsRes, ordersRes] = await Promise.allSettled([
      apiFetch<unknown>(CUSTOMER_STATS_ENDPOINT),
      apiFetch<unknown>(MY_ORDERS_ENDPOINT),
    ]);

    if (statsRes.status === 'fulfilled') {
      setStats(unwrapCustomerStats(statsRes.value));
    }

    if (ordersRes.status === 'fulfilled') {
      setOrders(extractArray<OrderRecord>(ordersRes.value, ['orders', 'items']));
    } else {
      const reason = ordersRes.reason;
      setError(
        reason instanceof Error
          ? reason.message
          : 'Could not load your orders. Please try again.'
      );
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCancelOrder = async (orderId: string) => {
    if (!orderId) return;
    if (!window.confirm('Cancel this pending order?')) return;

    setCancellingId(orderId);
    try {
      await apiFetch(`${ORDER_CANCEL_BASE}/${orderId}/cancel`, {
        method: 'PATCH',
      });
      toast.success('Order cancelled.');
      await loadData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not cancel this order.'
      );
    } finally {
      setCancellingId(null);
    }
  };

  const derivedStatusCounts = useMemo(() => {
    if (stats && Object.keys(stats.ordersByStatus).length > 0) {
      return stats.ordersByStatus;
    }
    const counts: Record<string, number> = {};
    for (const o of orders) {
      const s = getOrderStatus(o);
      counts[s] = (counts[s] || 0) + 1;
    }
    return counts;
  }, [stats, orders]);

  const totalOrders = stats?.overview.totalOrders ?? orders.length;
  const deliveredOrders =
    derivedStatusCounts.delivered ??
    orders.filter((o) => getOrderStatus(o) === 'delivered').length;
  const cancelledOrders =
    derivedStatusCounts.cancelled ??
    orders.filter((o) => getOrderStatus(o) === 'cancelled').length;
  const activeOrders = Math.max(
    0,
    totalOrders - deliveredOrders - cancelledOrders
  );
  const totalSpent =
    stats?.overview.totalSpent ??
    orders
      .filter((o) => getOrderStatus(o) !== 'cancelled')
      .reduce((sum, o) => sum + getOrderTotal(o), 0);
  const reviewCount = stats?.overview.reviewCount ?? 0;

  const orderSummaryBars: MetricBarItem[] = [
    { name: 'Total', value: totalOrders, colorKey: 'total' },
    { name: 'Active', value: activeOrders, colorKey: 'pending' },
    { name: 'Delivered', value: deliveredOrders, colorKey: 'delivered' },
    { name: 'Cancelled', value: cancelledOrders, colorKey: 'cancelled' },
    { name: 'Reviews', value: reviewCount, colorKey: 'available' },
  ];

  const recentOrderRows = useMemo(() => {
    if (stats?.recentOrders.length) return stats.recentOrders;
    return orders.slice(0, 5) as unknown as Array<Record<string, unknown>>;
  }, [stats, orders]);

  const initials = (user?.name || user?.email || 'C')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const statCards = [
    {
      label: 'Total Orders',
      value: String(totalOrders),
      icon: Package,
      tone: 'bg-blue-50 text-blue-700',
    },
    {
      label: 'Active / Pending',
      value: String(activeOrders),
      icon: Clock,
      tone: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Delivered Orders',
      value: String(deliveredOrders),
      icon: CheckCircle2,
      tone: 'bg-green-50 text-green-700',
    },
    {
      label: 'Total Spent',
      value: formatBDT(totalSpent),
      icon: TrendingUp,
      tone: 'bg-emerald-100 text-emerald-800',
    },
  ];

  const tabs: Array<{ id: CustomerTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'orders', label: 'My Orders', count: totalOrders },
    { id: 'profile', label: 'Profile' },
  ];

  return (
    <div className="min-h-screen w-full bg-gray-50/70 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3.5">
            {hasValidAvatar ? (
              <img
                src={userImage.trim()}
                alt={user?.name || 'Customer'}
                className="h-12 w-12 rounded-2xl border border-emerald-100 object-cover"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-base font-bold text-emerald-800">
                {initials || 'C'}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">
                  Welcome, {user?.name || 'Customer'}
                </h1>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  {formatRoleLabel(userRole || 'customer')}
                </span>
              </div>
              <p className="text-sm text-gray-500">{user?.email || '—'}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/cart"
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <ShoppingCart className="h-4 w-4" />
              Cart ({totalItems})
            </Link>
            <button
              type="button"
              onClick={() => setTab('profile')}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <UserCircle2 className="h-4 w-4" />
              Edit Profile
            </button>
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex gap-2 overflow-x-auto pb-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${
                tab === t.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'border border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              {t.id === 'profile' && <UserCircle2 className="h-4 w-4" />}
              <span>{t.label}</span>
              {typeof t.count === 'number' && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    tab === t.id
                      ? 'bg-white/20 text-white'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {tab === 'overview' &&
          (loading ? (
            <OverviewSkeleton />
          ) : (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {statCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.label}
                      className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm transition hover:border-emerald-200"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                          {card.label}
                        </span>
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.tone}`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                      </div>
                      <p className="mt-3 text-2xl font-bold text-gray-900">
                        {card.value}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <MetricBarChart
                  title="Order & Activity Summary"
                  subtitle="Your shopping snapshot from GreenBasket"
                  data={orderSummaryBars}
                />
                <StatusBreakdownChart
                  title="Orders by Status"
                  subtitle="Live status distribution of your orders"
                  counts={derivedStatusCounts}
                />
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm lg:col-span-2">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-base font-bold text-gray-900">
                        Recent Orders
                      </h2>
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                        <Star className="h-3.5 w-3.5" />
                        {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('orders')}
                      className="text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      View all orders
                    </button>
                  </div>

                  {recentOrderRows.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-gray-200 py-10 text-center">
                      <Package className="mx-auto h-9 w-9 text-gray-300" />
                      <p className="mt-2 text-sm text-gray-600">
                        You have not placed any orders yet.
                      </p>
                      <Link
                        href="/products"
                        className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Start Shopping
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
                        <thead>
                          <tr className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            <th className="py-2 pr-4">Order #</th>
                            <th className="py-2 pr-4">Payment</th>
                            <th className="py-2 pr-4">Status</th>
                            <th className="py-2 pr-4 text-right">Total</th>
                            <th className="py-2 text-right">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {recentOrderRows.map((ro, idx) => {
                            const key =
                              readStr(ro, '_id') ||
                              readStr(ro, 'id') ||
                              String(idx);
                            const oStatus =
                              readStr(ro, 'orderStatus') ||
                              readStr(ro, 'status') ||
                              'pending';
                            const pStatus =
                              readStr(ro, 'paymentStatus') || 'pending';
                            return (
                              <tr key={key} className="hover:bg-gray-50/70">
                                <td className="py-2.5 pr-4 font-semibold text-gray-900">
                                  {readStr(ro, 'orderNumber') ||
                                    `#${key.slice(-6)}`}
                                </td>
                                <td className="py-2.5 pr-4 capitalize text-gray-600">
                                  {pStatus}
                                </td>
                                <td className="py-2.5 pr-4">
                                  <span
                                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${getOrderStatusBadge(
                                      oStatus
                                    )}`}
                                  >
                                    {ORDER_STATUS_LABELS[oStatus] || oStatus}
                                  </span>
                                </td>
                                <td className="py-2.5 pr-4 text-right font-semibold text-gray-900">
                                  {formatBDT(
                                    readNum(ro, 'totalAmount') ||
                                      readNum(ro, 'total')
                                  )}
                                </td>
                                <td className="py-2.5 text-right text-xs text-gray-500">
                                  {formatDate(
                                    readStr(ro, 'createdAt') || undefined
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
                  <h2 className="mb-4 text-base font-bold text-gray-900">
                    Quick Actions
                  </h2>
                  <div className="space-y-3">
                    <Link
                      href="/products"
                      className="flex items-center justify-between rounded-xl border border-gray-200 p-3.5 text-sm font-semibold text-gray-800 transition hover:border-emerald-300 hover:bg-emerald-50/50"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <ShoppingBag className="h-4 w-4 text-emerald-600" />
                        Browse Fresh Groceries
                      </span>
                      <ArrowRight className="h-4 w-4 text-gray-400" />
                    </Link>
                    <Link
                      href="/recipes"
                      className="flex items-center justify-between rounded-xl border border-gray-200 p-3.5 text-sm font-semibold text-gray-800 transition hover:border-emerald-300 hover:bg-emerald-50/50"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Sparkles className="h-4 w-4 text-emerald-600" />
                        AI Recipe Assistant
                      </span>
                      <ArrowRight className="h-4 w-4 text-gray-400" />
                    </Link>
                    <Link
                      href="/cart"
                      className="flex items-center justify-between rounded-xl border border-gray-200 p-3.5 text-sm font-semibold text-gray-800 transition hover:border-emerald-300 hover:bg-emerald-50/50"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <ShoppingCart className="h-4 w-4 text-emerald-600" />
                        Open Cart ({totalItems})
                      </span>
                      <ArrowRight className="h-4 w-4 text-gray-400" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}

        {tab === 'orders' && (
          <div className="space-y-4">
            {loading ? (
              <div className="flex min-h-[220px] items-center justify-center rounded-2xl border border-gray-200/80 bg-white">
                <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
              </div>
            ) : orders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-200 bg-white py-14 text-center">
                <Package className="mx-auto h-10 w-10 text-gray-300" />
                <p className="mt-3 text-sm font-semibold text-gray-800">
                  No orders found yet.
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Fresh groceries are just a click away.
                </p>
                <Link
                  href="/products"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Browse Products
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              orders.map((order, idx) => {
                const id = getRecordId(order) || String(idx);
                const status = getOrderStatus(order);
                const total = getOrderTotal(order);
                const isOpen = expandedId === id;
                const orderRec = asRecord(order);
                const paymentStatus =
                  readStr(orderRec, 'paymentStatus') || 'pending';
                const paymentMethod = (
                  readStr(orderRec, 'paymentMethod') || 'cod'
                ).toLowerCase();
                const note = readStr(orderRec, 'note');
                const shipping = asRecord(orderRec.shippingAddress);
                const rawItems = Array.isArray(orderRec.items)
                  ? orderRec.items
                  : [];

                return (
                  <div
                    key={id}
                    className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                      <div>
                        <p className="text-sm font-bold text-gray-900">
                          {readStr(orderRec, 'orderNumber') ||
                            `Order #${id.slice(-6)}`}
                        </p>
                        <p className="mt-0.5 text-xs text-gray-500">
                          {formatDate(
                            readStr(orderRec, 'createdAt') || undefined
                          )}{' '}
                          · {rawItems.length}{' '}
                          {rawItems.length === 1 ? 'item' : 'items'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getOrderStatusBadge(
                            status
                          )}`}
                        >
                          {ORDER_STATUS_LABELS[status] || status}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${getPaymentStatusBadge(
                            paymentStatus
                          )}`}
                        >
                          {paymentStatus}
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
                                {readStr(shipping, 'fullName') ||
                                  readStr(shipping, 'name') ||
                                  user?.name ||
                                  '—'}
                              </p>
                              <p>
                                {readStr(shipping, 'address') || '—'}
                                {readStr(shipping, 'city')
                                  ? `, ${readStr(shipping, 'city')}`
                                  : ''}
                              </p>
                              {readStr(shipping, 'phone') && (
                                <p>{readStr(shipping, 'phone')}</p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-start gap-2">
                            <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            <div>
                              <p className="font-semibold text-gray-900">
                                Payment Method
                              </p>
                              <p>
                                {PAYMENT_METHOD_LABELS[paymentMethod] ||
                                  paymentMethod.toUpperCase()}
                              </p>
                              {note && (
                                <p className="mt-1 italic">Note: {note}</p>
                              )}
                            </div>
                          </div>
                        </div>

                        {rawItems.length > 0 && (
                          <ul className="divide-y divide-gray-200/70 rounded-xl border border-gray-200 bg-white px-4">
                            {rawItems.map((rawItem, itemIdx) => {
                              const item = asRecord(rawItem);
                              const prodObj = asRecord(item.product);
                              const label =
                                readStr(item, 'title') ||
                                readStr(item, 'name') ||
                                readStr(prodObj, 'title') ||
                                readStr(prodObj, 'name') ||
                                'Grocery Item';
                              const qty = readNum(item, 'quantity') || 1;
                              const unitPrice =
                                readNum(item, 'price') ||
                                readNum(item, 'unitPrice');
                              const lineTotal =
                                readNum(item, 'lineTotal') || unitPrice * qty;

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
                                    {formatBDT(lineTotal)}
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
        )}

        {tab === 'profile' && (
          <AdminProfileTab
            title="Edit Customer Profile"
            subtitle="Update your name, contact number, delivery address, and avatar."
            defaultRole="customer"
          />
        )}
      </div>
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