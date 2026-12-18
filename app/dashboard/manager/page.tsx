'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Store,
  Package,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ShoppingBag,
  Clock,
  TrendingUp,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  AlertCircle,
  Loader2,
  Search,
  X,
  Leaf,
  UserCircle2,
  Image as ImageIcon,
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
import { apiFetch, formatBDT } from '@/lib/api';
import {
  ORDER_STATUS_OPTIONS,
  extractArray,
  extractObject,
  formatDate,
  getOrderStatus,
  getOrderStatusBadge,
  getOrderTotal,
  getPaymentStatusBadge,
  getRecordId,
  type CategoryRecord,
  type OrderRecord,
  type StoreRecord,
} from '@/lib/dashboard-helpers';
import type { Product } from '@/types';

const MANAGER_STATS_ENDPOINT = '/dashboard/manager';
const PRODUCTS_ENDPOINT = '/products';
const CATEGORIES_ENDPOINT = '/categories';
const STORE_ORDERS_ENDPOINT = '/orders/store-orders';
const ORDERS_BASE_ENDPOINT = '/orders';
const MY_STORE_ENDPOINT = '/stores/my-store';
const MY_PRODUCTS_ENDPOINT = '/products/my-products';

type ManagerTab = 'overview' | 'store' | 'add' | 'orders' | 'profile';

interface ProductFormState {
  title: string;
  category: string;
  price: string;
  discountPrice: string;
  unit: string;
  stock: string;
  imageUrl: string;
  description: string;
  isOrganic: boolean;
  isFeatured: boolean;
}

interface ManagerStatsOverview {
  totalProducts: number;
  activeProducts: number;
  availableProducts: number;
  lowStockCount: number;
  outOfStockProducts: number;
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  storeRevenue: number;
  unitsSold: number;
}

interface ManagerStatsPayload {
  store?: { id?: string; name?: string };
  overview: ManagerStatsOverview;
  ordersByStatus: Record<string, number>;
  lowStockProducts: Array<Record<string, unknown>>;
  recentOrders: Array<Record<string, unknown>>;
}

const EMPTY_FORM: ProductFormState = {
  title: '',
  category: '',
  price: '',
  discountPrice: '',
  unit: 'kg',
  stock: '20',
  imageUrl: '',
  description: '',
  isOrganic: false,
  isFeatured: false,
};

const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing / Ready for Delivery',
  shipped: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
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

function readPersonLabel(obj: unknown, keys: string[]): string {
  const rec = asRecord(obj);
  for (const key of keys) {
    const val = rec[key];
    if (typeof val === 'string' && val.trim()) return val.trim();
    if (val && typeof val === 'object') {
      const nested = val as Record<string, unknown>;
      if (typeof nested.name === 'string' && nested.name.trim()) {
        return nested.name.trim();
      }
      if (typeof nested.email === 'string' && nested.email.trim()) {
        return nested.email.trim();
      }
    }
  }
  return '';
}

function unwrapManagerStats(raw: unknown): ManagerStatsPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const env = raw as { data?: Partial<ManagerStatsPayload> } & Partial<ManagerStatsPayload>;
  const body = env.data && env.data.overview ? env.data : env;
  if (!body.overview) return null;

  const ov = body.overview;
  return {
    store: body.store,
    overview: {
      totalProducts: Number(ov.totalProducts ?? 0),
      activeProducts: Number(ov.activeProducts ?? 0),
      availableProducts: Number(ov.availableProducts ?? 0),
      lowStockCount: Number(ov.lowStockCount ?? 0),
      outOfStockProducts: Number(ov.outOfStockProducts ?? 0),
      totalOrders: Number(ov.totalOrders ?? 0),
      pendingOrders: Number(ov.pendingOrders ?? 0),
      completedOrders: Number(ov.completedOrders ?? 0),
      storeRevenue: Number(ov.storeRevenue ?? 0),
      unitsSold: Number(ov.unitsSold ?? 0),
    },
    ordersByStatus:
      body.ordersByStatus && typeof body.ordersByStatus === 'object'
        ? body.ordersByStatus
        : {},
    lowStockProducts: Array.isArray(body.lowStockProducts)
      ? body.lowStockProducts
      : [],
    recentOrders: Array.isArray(body.recentOrders) ? body.recentOrders : [],
  };
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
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

function ManagerDashboardContent() {
  const { data: session } = useSession();
  const user = session?.user;
  const userRole = (user as { role?: string } | undefined)?.role;

  const [tab, setTab] = useState<ManagerTab>('overview');
  const [stats, setStats] = useState<ManagerStatsPayload | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [store, setStore] = useState<StoreRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setOrdersError(null);

    const [catRes, prodRes, orderRes, statsRes, storesRes] =
      await Promise.allSettled([
        apiFetch<unknown>(CATEGORIES_ENDPOINT),
        apiFetch<unknown>(`${MY_PRODUCTS_ENDPOINT}?limit=100`),
        apiFetch<unknown>(STORE_ORDERS_ENDPOINT),
        apiFetch<unknown>(MANAGER_STATS_ENDPOINT),
        apiFetch<unknown>(MY_STORE_ENDPOINT),
      ]);

    if (catRes.status === 'fulfilled') {
      setCategories(
        extractArray<CategoryRecord>(catRes.value, ['categories', 'items'])
      );
    }
    if (prodRes.status === 'fulfilled') {
      setProducts(extractArray<Product>(prodRes.value, ['products', 'items']));
    }
    if (orderRes.status === 'fulfilled') {
      setOrders(extractArray<OrderRecord>(orderRes.value, ['orders', 'items']));
    } else {
      setOrdersError(`Could not load store orders from ${STORE_ORDERS_ENDPOINT}.`);
    }

    if (statsRes.status === 'fulfilled') {
      const parsed = unwrapManagerStats(statsRes.value);
      setStats(parsed);
      const storeFromStats = extractObject<StoreRecord>(statsRes.value, ['store']);
      if (storeFromStats?.name) setStore(storeFromStats);
    }
    if (storesRes.status === 'fulfilled') {
      const myStore = extractObject<StoreRecord>(storesRes.value, ['store']);
      if (myStore?.name) setStore((prev) => prev || myStore);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateTab = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      category: categories[0]?._id || categories[0]?.id || '',
    });
    setTab('add');
  };

  const openEditForm = (product: Product) => {
    const catId =
      typeof product.category === 'object' && product.category !== null
        ? (product.category as { _id?: string })._id || ''
        : typeof product.category === 'string'
          ? product.category
          : '';
    const desc =
      (product as Product & { description?: string }).description || '';

    setEditingId(product._id);
    setForm({
      title: product.title,
      category: catId,
      price: String(product.price),
      discountPrice:
        product.discountPrice && product.discountPrice > 0
          ? String(product.discountPrice)
          : '',
      unit: product.unit || 'kg',
      stock: String(product.stock ?? 0),
      imageUrl: product.images?.[0] || '',
      description: desc,
      isOrganic: Boolean(product.isOrganic),
      isFeatured: Boolean(product.isFeatured),
    });
    setTab('add');
  };

  const handleSaveProduct = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Product name is required.');
      return;
    }

    const priceNum = Number(form.price);
    const discountNum = form.discountPrice ? Number(form.discountPrice) : 0;
    const stockNum = Number(form.stock);

    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      toast.error('Enter a valid positive price.');
      return;
    }
    if (discountNum < 0 || discountNum >= priceNum) {
      toast.error('Discount price must be 0 or lower than regular price.');
      return;
    }
    if (
      form.imageUrl.trim() &&
      !/^https?:\/\/\S+$/i.test(form.imageUrl.trim())
    ) {
      toast.error('Image URL must start with http:// or https://');
      return;
    }

    setSaving(true);
    try {
      const storeId = store ? getRecordId(store) : stats?.store?.id || '';
      const payload: Record<string, unknown> = {
        title: form.title.trim(),
        category: form.category || undefined,
        price: priceNum,
        discountPrice: discountNum,
        unit: form.unit.trim() || 'kg',
        stock: Number.isFinite(stockNum) ? Math.max(0, stockNum) : 0,
        images: form.imageUrl.trim() ? [form.imageUrl.trim()] : [],
        description: form.description.trim(),
        isOrganic: form.isOrganic,
        isFeatured: form.isFeatured,
      };
      if (storeId) {
        payload.store = storeId;
        payload.storeId = storeId;
      }

      if (editingId) {
        await apiFetch(`${PRODUCTS_ENDPOINT}/${editingId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        toast.success('Product updated successfully.');
      } else {
        await apiFetch(PRODUCTS_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        toast.success('Product added successfully.');
      }

      setEditingId(null);
      setForm({
        ...EMPTY_FORM,
        category: categories[0]?._id || categories[0]?.id || '',
      });
      await loadData();
      setTab('store');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not save product.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!window.confirm(`Delete "${product.title}"?`)) return;
    try {
      await apiFetch(`${PRODUCTS_ENDPOINT}/${product._id}`, {
        method: 'DELETE',
      });
      toast.success('Product deleted.');
      await loadData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not delete product.'
      );
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: string) => {
    setUpdatingOrderId(orderId);
    try {
      await apiFetch(`${ORDERS_BASE_ENDPOINT}/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      toast.success(
        `Order updated to ${ORDER_STATUS_LABELS[status] || status}.`
      );
      await loadData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not update order status.'
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of categories) {
      const id = getRecordId(cat);
      if (id && cat.name) map.set(id, cat.name);
    }
    return map;
  }, [categories]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => {
      const catLabel =
        typeof p.category === 'object' && p.category !== null
          ? (p.category as { name?: string }).name || ''
          : categoryNameById.get(String(p.category || '')) || '';
      return (
        p.title.toLowerCase().includes(q) ||
        catLabel.toLowerCase().includes(q) ||
        (p.unit || '').toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryNameById]);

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

  const totalProducts = stats?.overview.totalProducts ?? products.length;
  const availableProducts =
    stats?.overview.availableProducts ??
    products.filter((p) => (p.stock ?? 0) > 0).length;
  const lowStockCount =
    stats?.overview.lowStockCount ??
    products.filter((p) => (p.stock ?? 0) > 0 && (p.stock ?? 0) <= 10).length;
  const outOfStockProducts =
    stats?.overview.outOfStockProducts ??
    products.filter((p) => (p.stock ?? 0) <= 0).length;
  const totalOrders = stats?.overview.totalOrders ?? orders.length;
  const pendingOrders =
    stats?.overview.pendingOrders ?? derivedStatusCounts.pending ?? 0;
  const completedOrders =
    stats?.overview.completedOrders ?? derivedStatusCounts.delivered ?? 0;
  const totalSales =
    stats?.overview.storeRevenue ??
    orders
      .filter((o) => getOrderStatus(o) !== 'cancelled')
      .reduce((sum, o) => sum + getOrderTotal(o), 0);

  const inventoryChartData: MetricBarItem[] = [
    { name: 'Total', value: totalProducts, colorKey: 'total' },
    { name: 'Available', value: availableProducts, colorKey: 'available' },
    { name: 'Low Stock', value: lowStockCount, colorKey: 'low' },
    { name: 'Out of Stock', value: outOfStockProducts, colorKey: 'out' },
  ];

  const recentOrderRows = useMemo(() => {
    if (stats?.recentOrders.length) return stats.recentOrders;
    return orders.slice(0, 5) as unknown as Array<Record<string, unknown>>;
  }, [stats, orders]);

  const lowStockList = useMemo(() => {
    if (stats?.lowStockProducts.length) return stats.lowStockProducts;
    return products
      .filter((p) => (p.stock ?? 0) <= 10)
      .slice(0, 6)
      .map((p) => ({
        _id: p._id,
        name: p.title,
        title: p.title,
        stock: p.stock ?? 0,
      }));
  }, [stats, products]);

  const storeName = store?.name || stats?.store?.name || 'My Assigned Store';

  const statCards = [
    {
      label: 'Total Products',
      value: String(totalProducts),
      icon: Package,
      tone: 'bg-blue-50 text-blue-700',
    },
    {
      label: 'Available Products',
      value: String(availableProducts),
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Low Stock Products',
      value: String(lowStockCount),
      icon: AlertTriangle,
      tone: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Out of Stock',
      value: String(outOfStockProducts),
      icon: XCircle,
      tone: 'bg-rose-50 text-rose-700',
    },
    {
      label: 'Total Orders',
      value: String(totalOrders),
      icon: ShoppingBag,
      tone: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Pending Orders',
      value: String(pendingOrders),
      icon: Clock,
      tone: 'bg-orange-50 text-orange-700',
    },
    {
      label: 'Completed Orders',
      value: String(completedOrders),
      icon: CheckCircle2,
      tone: 'bg-green-50 text-green-700',
    },
    {
      label: 'Total Sales',
      value: formatBDT(totalSales),
      icon: TrendingUp,
      tone: 'bg-emerald-100 text-emerald-800',
    },
  ];

  const tabs: Array<{ id: ManagerTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'store', label: 'My Store', count: products.length },
    { id: 'add', label: editingId ? 'Edit Product' : 'Add Product' },
    { id: 'orders', label: 'Manage Orders', count: orders.length },
    { id: 'profile', label: 'Profile' },
  ];

  const validPreviewUrl = /^https?:\/\/\S+$/i.test(form.imageUrl.trim());

  return (
    <div className="min-h-screen w-full bg-gray-50/70 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <Store className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">
                {storeName}
              </h1>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                {formatRoleLabel(userRole || 'manager')}
              </span>
            </div>
            <p className="text-sm text-gray-500">
              {user?.name || 'Store Manager'} · {user?.email || '—'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openCreateTab}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            <UserCircle2 className="h-4 w-4" />
            Profile
          </button>
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              if (t.id === 'add' && !editingId) {
                openCreateTab();
              } else {
                setTab(t.id);
              }
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${
              tab === t.id
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'border border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            {t.id === 'add' && <Plus className="h-4 w-4" />}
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
                title="Inventory Breakdown"
                subtitle="Stock availability across your assigned store"
                data={inventoryChartData}
              />
              <StatusBreakdownChart
                title="Orders by Status"
                subtitle="Live order pipeline for your store"
                counts={derivedStatusCounts}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm lg:col-span-2">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-bold text-gray-900">
                    Recent Store Orders
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('orders')}
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Manage all
                  </button>
                </div>

                {recentOrderRows.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-gray-200 py-8 text-center text-sm text-gray-500">
                    No orders have been placed for your store yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
                      <thead>
                        <tr className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                          <th className="py-2 pr-4">Order #</th>
                          <th className="py-2 pr-4">Payment</th>
                          <th className="py-2 pr-4">Status</th>
                          <th className="py-2 pr-4 text-right">Amount</th>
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
                          return (
                            <tr key={key} className="hover:bg-gray-50/70">
                              <td className="py-2.5 pr-4 font-semibold text-gray-900">
                                {readStr(ro, 'orderNumber') || `#${key.slice(-6)}`}
                              </td>
                              <td className="py-2.5 pr-4 capitalize text-gray-600">
                                {readStr(ro, 'paymentStatus') || 'pending'}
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
                                {formatDate(readStr(ro, 'createdAt') || undefined)}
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
                  Low Stock Alerts
                </h2>
                {lowStockList.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-gray-200 py-8 text-center text-sm text-gray-500">
                    All products are well stocked.
                  </p>
                ) : (
                  <ul className="divide-y divide-gray-100">
                    {lowStockList.slice(0, 6).map((item, idx) => {
                      const key =
                        readStr(item, '_id') ||
                        readStr(item, 'id') ||
                        String(idx);
                      const stock = readNum(item, 'stock');
                      const title =
                        readStr(item, 'title') ||
                        readStr(item, 'name') ||
                        'Product';
                      return (
                        <li
                          key={key}
                          className="flex items-center justify-between gap-2 py-2.5 text-sm"
                        >
                          <span className="truncate font-medium text-gray-800">
                            {title}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              stock <= 0
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {stock <= 0 ? 'Out of stock' : `${stock} left`}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </div>
        ))}

      {tab === 'store' && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                My Store Products ({filteredProducts.length})
              </h2>
              <p className="text-xs text-gray-500">
                Manage inventory, pricing, and availability for {storeName}.
              </p>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <div className="relative flex-1 sm:w-64 sm:flex-none">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search products..."
                  className="w-full rounded-xl border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-500"
                />
              </div>
              <button
                type="button"
                onClick={openCreateTab}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Plus className="h-4 w-4" />
                Add Product
              </button>
            </div>
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-72 animate-pulse rounded-2xl border border-gray-200 bg-gray-100"
                />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-200 py-12 text-center">
              <Package className="mx-auto h-10 w-10 text-gray-300" />
              <p className="mt-3 text-sm font-medium text-gray-700">
                No products found in your store.
              </p>
              <button
                type="button"
                onClick={openCreateTab}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Plus className="h-4 w-4" />
                Add Your First Product
              </button>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredProducts.map((product) => {
                const catLabel =
                  typeof product.category === 'object' && product.category !== null
                    ? (product.category as { name?: string }).name || 'Grocery'
                    : categoryNameById.get(String(product.category || '')) ||
                      'Grocery';
                const stock = product.stock ?? 0;
                const effective = (typeof product.discountPrice === 'number' && product.discountPrice > 0 && product.discountPrice < product.price ? product.discountPrice : product.price);
                const hasDiscount =
                  typeof product.discountPrice === 'number' &&
                  product.discountPrice > 0 &&
                  product.discountPrice < product.price;

                return (
                  <div
                    key={product._id}
                    className="flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm transition hover:border-emerald-200 hover:shadow-md"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-gray-100">
                      {product.images?.[0] ? (
                        <img
                          src={product.images[0]}
                          alt={product.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-gray-300">
                          <ImageIcon className="h-10 w-10" />
                        </div>
                      )}
                      {product.isOrganic && (
                        <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          <Leaf className="h-3 w-3" />
                          Organic
                        </span>
                      )}
                      <span
                        className={`absolute right-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          stock <= 0
                            ? 'bg-rose-100 text-rose-700'
                            : stock <= 10
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {stock <= 0
                          ? 'Out of Stock'
                          : stock <= 10
                            ? `Low: ${stock}`
                            : `Stock: ${stock}`}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col p-4">
                      <p className="text-xs font-medium text-emerald-700">
                        {catLabel}
                      </p>
                      <h3 className="mt-1 line-clamp-1 text-sm font-bold text-gray-900">
                        {product.title}
                      </h3>
                      <p className="mt-1 text-xs text-gray-500">
                        Unit: {product.unit || 'kg'}
                      </p>

                      <div className="mt-3 flex items-baseline gap-2">
                        <span className="text-base font-bold text-gray-900">
                          {formatBDT(effective)}
                        </span>
                        {hasDiscount && (
                          <span className="text-xs text-gray-400 line-through">
                            {formatBDT(product.price)}
                          </span>
                        )}
                      </div>

                      <div className="mt-auto flex items-center justify-between gap-2 border-t border-gray-100 pt-3">
                        <Link
                          href={`/products/${product._id}`}
                          className="text-xs font-semibold text-emerald-700 hover:underline"
                        >
                          View
                        </Link>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditForm(product)}
                            aria-label={`Edit ${product.title}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(product)}
                            aria-label={`Delete ${product.title}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'add' && (
        <div className="mx-auto max-w-4xl rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {editingId ? 'Edit Product' : 'Add New Product'}
              </h2>
              <p className="text-xs text-gray-500">
                Products are saved directly to your assigned store ({storeName}).
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY_FORM);
                  setTab('store');
                }}
                className="inline-flex items-center gap-1 rounded-full border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                <X className="h-3.5 w-3.5" />
                Cancel Edit
              </button>
            )}
          </div>

          <form onSubmit={handleSaveProduct} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="e.g. Fresh Red Tomatoes"
                  className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                  Store Name (Assigned)
                </label>
                <input
                  type="text"
                  value={storeName}
                  readOnly
                  disabled
                  className="w-full cursor-not-allowed rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-500"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                  Category
                </label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, category: e.target.value }))
                  }
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                >
                  <option value="">Select category</option>
                  {categories.map((cat) => {
                    const id = getRecordId(cat);
                    return (
                      <option key={id} value={id}>
                        {cat.name}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                  Unit *
                </label>
                <input
                  type="text"
                  required
                  value={form.unit}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, unit: e.target.value }))
                  }
                  placeholder="kg, 500g, 1L, pcs"
                  className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                  Stock Quantity *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.stock}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, stock: e.target.value }))
                  }
                  className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                  Regular Price (BDT) *
                </label>
                <input
                  type="number"
                  min={1}
                  step="0.01"
                  required
                  value={form.price}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, price: e.target.value }))
                  }
                  className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                  Discounted Price (BDT, Optional)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.discountPrice}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      discountPrice: e.target.value,
                    }))
                  }
                  placeholder="Leave blank if no discount"
                  className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                  Product Image URL
                </label>
                <input
                  type="url"
                  value={form.imageUrl}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, imageUrl: e.target.value }))
                  }
                  placeholder="https://images.unsplash.com/..."
                  className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex items-center justify-center overflow-hidden rounded-xl border border-dashed border-gray-200 bg-gray-50 p-2">
                {validPreviewUrl ? (
                  <img
                    src={form.imageUrl.trim()}
                    alt="Preview"
                    className="h-20 w-full rounded-lg object-cover"
                  />
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs text-gray-400">
                    <ImageIcon className="h-4 w-4" />
                    Image preview
                  </span>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                Description
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="Write a clear description about freshness, origin, and packaging..."
                className="w-full rounded-xl border border-gray-200 p-3 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={form.isOrganic}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, isOrganic: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                />
                Organic Product
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      isFeatured: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                />
                Featured on Home Page
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY_FORM);
                  setTab('store');
                }}
                className="rounded-full border border-gray-200 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    {editingId ? 'Update Product' : 'Add Product'}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {tab === 'orders' && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-base font-bold text-gray-900">
            Manage Store Orders ({orders.length})
          </h2>

          {ordersError && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{ordersError}</span>
            </div>
          )}

          {loading ? (
            <div className="flex min-h-[200px] items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
            </div>
          ) : orders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-200 py-10 text-center text-sm text-gray-500">
              No orders have been placed for your store yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
                <thead>
                  <tr className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    <th className="py-2.5 pr-4">Order #</th>
                    <th className="py-2.5 pr-4">Customer</th>
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Payment</th>
                    <th className="py-2.5 pr-4 text-right">Total</th>
                    <th className="py-2.5 text-right">Order Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {orders.map((order, idx) => {
                    const id = getRecordId(order) || String(idx);
                    const status = getOrderStatus(order);
                    const paymentStatus =
                      readStr(order, 'paymentStatus') || 'pending';
                    const shipping = asRecord(asRecord(order).shippingAddress);
                    const customerName =
                      readStr(shipping, 'fullName') ||
                      readPersonLabel(order, ['customer', 'userId', 'user']) ||
                      'Customer';

                    return (
                      <tr key={id} className="hover:bg-gray-50/70">
                        <td className="py-3 pr-4 font-semibold text-gray-900">
                          {readStr(order, 'orderNumber') || `#${id.slice(-6)}`}
                        </td>
                        <td className="py-3 pr-4 text-gray-700">
                          {customerName}
                        </td>
                        <td className="py-3 pr-4 text-xs text-gray-500">
                          {formatDate(readStr(order, 'createdAt') || undefined)}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${getPaymentStatusBadge(
                              paymentStatus
                            )}`}
                          >
                            {paymentStatus}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-right font-semibold text-gray-900">
                          {formatBDT(getOrderTotal(order))}
                        </td>
                        <td className="py-3 text-right">
                          <select
                            aria-label={`Order status for ${id}`}
                            disabled={updatingOrderId === id}
                            value={status}
                            onChange={(e) =>
                              handleUpdateOrderStatus(id, e.target.value)
                            }
                            className={`rounded-full border border-gray-200 px-3 py-1 text-xs font-semibold disabled:opacity-60 ${getOrderStatusBadge(
                              status
                            )}`}
                          >
                            {ORDER_STATUS_OPTIONS.map((opt) => (
                              <option
                                key={opt}
                                value={opt}
                                className="bg-white text-gray-900"
                              >
                                {ORDER_STATUS_LABELS[opt] || opt}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'profile' && (
        <AdminProfileTab
          title="Edit Manager Profile"
          subtitle="Update your store manager account details and contact information."
          defaultRole="manager"
        />
      )}
    </div>
  );
}

export default function ManagerDashboardPage() {
  return (
    <ProtectedRoute allowedRoles={['manager']}>
      <ManagerDashboardContent />
    </ProtectedRoute>
  );
}