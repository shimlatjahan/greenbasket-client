'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ShieldCheck,
  Users,
  UserCheck,
  Store,
  ShoppingBag,
  Package,
  Tags,
  TrendingUp,
  Clock,
  CheckCircle2,
  CreditCard,
  UserCircle2,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  AlertCircle,
  Loader2,
  Search,
  Ban,
  Check,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import AdminTransactionsTab from '@/components/dashboard/AdminTransactionsTab';
import AdminProfileTab from '@/components/dashboard/AdminProfileTab';
import {
  MetricBarChart,
  RevenueTrendChart,
  StatusBreakdownChart,
  type MetricBarItem,
  type TrendPoint,
} from '@/components/dashboard/DashboardCharts';
import { useSession } from '@/lib/auth-client';
import { formatRoleLabel, normalizeRole } from '@/lib/auth-helpers';
import { apiFetch, formatBDT } from '@/lib/api';
import {
  ORDER_STATUS_OPTIONS,
  extractArray,
  formatDate,
  getOrderStatus,
  getOrderStatusBadge,
  getOrderTotal,
  getRecordId,
  type CategoryRecord,
  type OrderRecord,
  type StoreRecord,
  type UserRecord,
} from '@/lib/dashboard-helpers';
import type { UserRole } from '@/types';

const ADMIN_STATS_ENDPOINT = '/dashboard/admin';
const USERS_ENDPOINT = '/users';
const STORES_ENDPOINT = '/stores';
const ORDERS_ENDPOINT = '/orders';
const CATEGORIES_ENDPOINT = '/categories';

type AdminTab =
  | 'overview'
  | 'managers'
  | 'users'
  | 'stores'
  | 'orders'
  | 'transactions'
  | 'categories'
  | 'profile';

type AdminUserRecord = UserRecord & {
  isActive?: boolean;
};

interface AdminStatsOverview {
  totalUsers: number;
  totalCustomers: number;
  totalManagers: number;
  totalStores: number;
  totalCategories: number;
  totalProducts: number;
  totalOrders: number;
  totalReviews: number;
  paidRevenue: number;
  grossOrderValue: number;
}

interface AdminMonthlySale {
  month: string;
  revenue: number;
  orders: number;
}

interface AdminStatsPayload {
  overview: AdminStatsOverview;
  ordersByStatus: Record<string, number>;
  monthlySales: AdminMonthlySale[];
  topProducts: Array<Record<string, unknown>>;
  lowStockProducts: Array<Record<string, unknown>>;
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

function isUserActive(u: AdminUserRecord): boolean {
  return u.isActive !== false;
}

function unwrapStats(raw: unknown): AdminStatsPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const env = raw as { data?: Partial<AdminStatsPayload> } & Partial<AdminStatsPayload>;
  const body = env.data && env.data.overview ? env.data : env;
  if (!body.overview) return null;

  const ov = body.overview;
  return {
    overview: {
      totalUsers: Number(ov.totalUsers ?? 0),
      totalCustomers: Number(ov.totalCustomers ?? 0),
      totalManagers: Number(ov.totalManagers ?? 0),
      totalStores: Number(ov.totalStores ?? 0),
      totalCategories: Number(ov.totalCategories ?? 0),
      totalProducts: Number(ov.totalProducts ?? 0),
      totalOrders: Number(ov.totalOrders ?? 0),
      totalReviews: Number(ov.totalReviews ?? 0),
      paidRevenue: Number(ov.paidRevenue ?? 0),
      grossOrderValue: Number(ov.grossOrderValue ?? 0),
    },
    ordersByStatus:
      body.ordersByStatus && typeof body.ordersByStatus === 'object'
        ? body.ordersByStatus
        : {},
    monthlySales: Array.isArray(body.monthlySales) ? body.monthlySales : [],
    topProducts: Array.isArray(body.topProducts) ? body.topProducts : [],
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

function AdminDashboardContent() {
  const { data: session } = useSession();
  const currentUser = session?.user;
  const currentUserId =
    (currentUser as { id?: string; _id?: string } | undefined)?.id ||
    (currentUser as { id?: string; _id?: string } | undefined)?._id ||
    '';

  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminStatsPayload | null>(null);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [stores, setStores] = useState<StoreRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [warnings, setWarnings] = useState<string[]>([]);

  const [managerSearch, setManagerSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);

  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);

  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatDesc, setEditCatDesc] = useState('');
  const [savingCat, setSavingCat] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const nextWarnings: string[] = [];

    const [statsRes, usersRes, storesRes, ordersRes, catsRes] =
      await Promise.allSettled([
        apiFetch<unknown>(ADMIN_STATS_ENDPOINT),
        apiFetch<unknown>(USERS_ENDPOINT),
        apiFetch<unknown>('/stores/admin/all'),
        apiFetch<unknown>('/orders/store-orders'),
        apiFetch<unknown>(CATEGORIES_ENDPOINT),
      ]);

    if (statsRes.status === 'fulfilled') {
      const parsed = unwrapStats(statsRes.value);
      setStats(parsed);
      if (!parsed) nextWarnings.push('Admin Stats (/dashboard/admin)');
    } else {
      nextWarnings.push(`Admin Stats (${ADMIN_STATS_ENDPOINT})`);
    }

    if (usersRes.status === 'fulfilled') {
      setUsers(extractArray<AdminUserRecord>(usersRes.value, ['users', 'items']));
    } else {
      nextWarnings.push(`Users (${USERS_ENDPOINT})`);
    }

    if (storesRes.status === 'fulfilled') {
      setStores(extractArray<StoreRecord>(storesRes.value, ['stores', 'items']));
    } else {
      nextWarnings.push('Stores (/stores/admin/all)');
    }

    if (ordersRes.status === 'fulfilled') {
      setOrders(extractArray<OrderRecord>(ordersRes.value, ['orders', 'items']));
    } else {
      nextWarnings.push('Orders (/orders/store-orders)');
    }

    if (catsRes.status === 'fulfilled') {
      setCategories(
        extractArray<CategoryRecord>(catsRes.value, ['categories', 'items'])
      );
    } else {
      nextWarnings.push(`Categories (${CATEGORIES_ENDPOINT})`);
    }

    setWarnings(nextWarnings);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRoleChange = async (userId: string, role: UserRole) => {
    try {
      await apiFetch(`${USERS_ENDPOINT}/${userId}/role`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      toast.success(`Role updated to ${formatRoleLabel(role)}.`);
      setUsers((prev) =>
        prev.map((u) => (getRecordId(u) === userId ? { ...u, role } : u))
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not update user role.'
      );
    }
  };

  const handleToggleUserStatus = async (user: AdminUserRecord) => {
    const id = getRecordId(user);
    if (!id) return;
    const nextActive = !isUserActive(user);
    setTogglingUserId(id);
    try {
      const res = await apiFetch<unknown>(`${USERS_ENDPOINT}/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const env = asRecord(res);
      const data = asRecord(env.data);
      const finalActive =
        typeof data.isActive === 'boolean' ? data.isActive : nextActive;

      setUsers((prev) =>
        prev.map((u) =>
          getRecordId(u) === id ? { ...u, isActive: finalActive } : u
        )
      );
      toast.success(
        finalActive ? 'Account activated.' : 'Account deactivated.'
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not update account status.'
      );
    } finally {
      setTogglingUserId(null);
    }
  };

  const handleToggleStore = async (store: StoreRecord) => {
    const id = getRecordId(store);
    if (!id) return;
    const nextActive = store.isActive === false;
    try {
      await apiFetch(`${STORES_ENDPOINT}/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: nextActive }),
      });
      toast.success(nextActive ? 'Store activated.' : 'Store deactivated.');
      setStores((prev) =>
        prev.map((s) =>
          getRecordId(s) === id ? { ...s, isActive: nextActive } : s
        )
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not update store status.'
      );
    }
  };

  const handleOrderStatus = async (orderId: string, status: string) => {
    try {
      await apiFetch(`${ORDERS_ENDPOINT}/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      toast.success(
        `Order updated to ${ORDER_STATUS_LABELS[status] || status}.`
      );
      setOrders((prev) =>
        prev.map((o) =>
          getRecordId(o) === orderId ? { ...o, status, orderStatus: status } : o
        )
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not update order status.'
      );
    }
  };

  const handleCreateCategory = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setCreatingCat(true);
    try {
      await apiFetch(CATEGORIES_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: catName.trim(),
          description: catDesc.trim(),
        }),
      });
      toast.success('Category created.');
      setCatName('');
      setCatDesc('');
      loadData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not create category.'
      );
    } finally {
      setCreatingCat(false);
    }
  };

  const startEditCategory = (cat: CategoryRecord) => {
    const id = getRecordId(cat);
    if (!id) return;
    setEditingCatId(id);
    setEditCatName(cat.name || '');
    setEditCatDesc(cat.description || '');
  };

  const handleSaveCategory = async (id: string) => {
    const trimmed = editCatName.trim();
    if (!trimmed) {
      toast.error('Category name cannot be empty.');
      return;
    }
    setSavingCat(true);
    try {
      await apiFetch(`${CATEGORIES_ENDPOINT}/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmed,
          description: editCatDesc.trim(),
        }),
      });
      setCategories((prev) =>
        prev.map((c) =>
          getRecordId(c) === id
            ? { ...c, name: trimmed, description: editCatDesc.trim() }
            : c
        )
      );
      setEditingCatId(null);
      toast.success('Category updated.');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not update category.'
      );
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (cat: CategoryRecord) => {
    const id = getRecordId(cat);
    if (!id) return;
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    try {
      await apiFetch(`${CATEGORIES_ENDPOINT}/${id}`, { method: 'DELETE' });
      toast.success('Category deleted.');
      setCategories((prev) => prev.filter((c) => getRecordId(c) !== id));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not delete category.'
      );
    }
  };

  const managers = useMemo(
    () => users.filter((u) => normalizeRole(u.role) === 'manager'),
    [users]
  );

  const filteredManagers = useMemo(() => {
    const q = managerSearch.trim().toLowerCase();
    if (!q) return managers;
    return managers.filter(
      (u) =>
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q)
    );
  }, [managers, managerSearch]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.role || '').toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const storeByOwnerId = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of stores) {
      const storeName = readStr(s, 'name');
      const rec = asRecord(s);
      for (const key of ['ownerId', 'managerId', 'owner', 'userId']) {
        const ref = rec[key];
        if (typeof ref === 'string' && ref && storeName) {
          map.set(ref, storeName);
        } else if (ref && typeof ref === 'object') {
          const refObj = ref as Record<string, unknown>;
          const refId =
            (typeof refObj._id === 'string' && refObj._id) ||
            (typeof refObj.id === 'string' && refObj.id) ||
            '';
          if (refId && storeName) map.set(refId, storeName);
        }
      }
    }
    return map;
  }, [stores]);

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

  const totalCustomers =
    stats?.overview.totalCustomers ??
    users.filter((u) => normalizeRole(u.role) === 'customer').length;
  const totalManagers = stats?.overview.totalManagers ?? managers.length;
  const totalStores = stats?.overview.totalStores ?? stores.length;
  const totalProducts = stats?.overview.totalProducts ?? 0;
  const totalOrders = stats?.overview.totalOrders ?? orders.length;
  const pendingOrders = derivedStatusCounts.pending ?? 0;
  const deliveredOrders = derivedStatusCounts.delivered ?? 0;
  const paidRevenue =
    stats?.overview.paidRevenue ??
    orders
      .filter((o) => getOrderStatus(o) !== 'cancelled')
      .reduce((sum, o) => sum + getOrderTotal(o), 0);

  const monthlyTrendData: TrendPoint[] = useMemo(() => {
    if (!stats?.monthlySales.length) return [];
    return stats.monthlySales.map((m) => ({
      label: m.month,
      revenue: m.revenue,
      orders: m.orders,
    }));
  }, [stats]);

  const metricBarData: MetricBarItem[] = useMemo(() => {
    const top = stats?.topProducts ?? [];
    if (top.length > 0) {
      const mapped = top
        .slice(0, 6)
        .map((item) => {
          const name =
            readStr(item, 'name') ||
            readStr(item, 'productName') ||
            readStr(item, '_id') ||
            'Product';
          const value =
            readNum(item, 'totalSold') ||
            readNum(item, 'unitsSold') ||
            readNum(item, 'quantity') ||
            readNum(item, 'revenue');
          return { name: name.slice(0, 18), value };
        })
        .filter((d) => d.value > 0);
      if (mapped.length > 0) return mapped;
    }
    return [
      { name: 'Customers', value: totalCustomers },
      { name: 'Managers', value: totalManagers },
      { name: 'Stores', value: totalStores },
      { name: 'Products', value: totalProducts },
      { name: 'Orders', value: totalOrders },
    ];
  }, [stats, totalCustomers, totalManagers, totalStores, totalProducts, totalOrders]);

  const recentOrderRows = useMemo(() => {
    if (stats?.recentOrders.length) return stats.recentOrders;
    return orders.slice(0, 5) as unknown as Array<Record<string, unknown>>;
  }, [stats, orders]);

  const tabs: Array<{ id: AdminTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'managers', label: 'Store Managers', count: managers.length },
    { id: 'users', label: 'All Users', count: users.length },
    { id: 'stores', label: 'Stores', count: stores.length },
    { id: 'orders', label: 'Orders', count: orders.length },
    { id: 'transactions', label: 'Transactions' },
    { id: 'categories', label: 'Categories', count: categories.length },
    { id: 'profile', label: 'Profile' },
  ];

  const statCards = [
    {
      label: 'Total Customers',
      value: String(totalCustomers),
      icon: Users,
      tone: 'bg-blue-50 text-blue-700',
    },
    {
      label: 'Total Store Managers',
      value: String(totalManagers),
      icon: UserCheck,
      tone: 'bg-teal-50 text-teal-700',
    },
    {
      label: 'Total Stores',
      value: String(totalStores),
      icon: Store,
      tone: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Total Products',
      value: String(totalProducts),
      icon: ShoppingBag,
      tone: 'bg-lime-50 text-lime-700',
    },
    {
      label: 'Total Orders',
      value: String(totalOrders),
      icon: Package,
      tone: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Pending Orders',
      value: String(pendingOrders),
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
      label: 'Total Revenue (Paid)',
      value: formatBDT(paidRevenue),
      icon: TrendingUp,
      tone: 'bg-emerald-100 text-emerald-800',
    },
  ];

  return (
    <div className="min-h-screen w-full bg-gray-50/70 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">
              Admin Dashboard
            </h1>
            <p className="text-sm text-gray-500">
              {currentUser?.name || 'Admin'} · {currentUser?.email || '—'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            <UserCircle2 className="h-4 w-4" />
            My Profile
          </button>
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </div>
      </div>

      {warnings.length > 0 && (
        <div className="mb-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Some endpoints could not be loaded: {warnings.join(', ')}. Showing
            available data.
          </span>
        </div>
      )}

      <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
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
            {t.id === 'transactions' && <CreditCard className="h-4 w-4" />}
            {t.id === 'categories' && <Tags className="h-4 w-4" />}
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
              {monthlyTrendData.length > 0 ? (
                <RevenueTrendChart
                  title="Monthly Sales Revenue"
                  subtitle="Revenue aggregated across non-cancelled orders"
                  data={monthlyTrendData}
                />
              ) : (
                <MetricBarChart
                  title="Platform Overview"
                  subtitle="Live counts from GreenBasket database"
                  data={metricBarData}
                />
              )}

              <StatusBreakdownChart
                title="Orders by Status"
                subtitle="MongoDB aggregation breakdown"
                counts={derivedStatusCounts}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm lg:col-span-2">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-bold text-gray-900">
                    Recent Orders
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('orders')}
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    View all
                  </button>
                </div>
                {recentOrderRows.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-gray-200 py-8 text-center text-sm text-gray-500">
                    No orders have been placed yet.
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
                          const oStatus =
                            readStr(ro, 'orderStatus') ||
                            readStr(ro, 'status') ||
                            'pending';
                          const pStatus = readStr(ro, 'paymentStatus') || 'pending';
                          const rowKey =
                            readStr(ro, '_id') || readStr(ro, 'id') || String(idx);
                          return (
                            <tr key={rowKey} className="hover:bg-gray-50/70">
                              <td className="py-2.5 pr-4 font-semibold text-gray-900">
                                {readStr(ro, 'orderNumber') || `#${rowKey.slice(-6)}`}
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
                {stats?.lowStockProducts.length ? (
                  <ul className="divide-y divide-gray-100">
                    {stats.lowStockProducts.slice(0, 6).map((item, idx) => {
                      const key =
                        readStr(item, '_id') ||
                        readStr(item, 'id') ||
                        String(idx);
                      const stock = readNum(item, 'stock');
                      return (
                        <li
                          key={key}
                          className="flex items-center justify-between gap-2 py-2.5 text-sm"
                        >
                          <span className="truncate font-medium text-gray-800">
                            {readStr(item, 'name') || 'Unnamed Product'}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              stock === 0
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {stock} left
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <MetricBarChart
                    title="Catalog Snapshot"
                    subtitle="Active counts"
                    data={metricBarData}
                  />
                )}
              </div>
            </div>
          </div>
        ))}

      {tab === 'managers' && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                Manage Store Managers ({filteredManagers.length})
              </h2>
              <p className="text-xs text-gray-500">
                View all registered Store Managers and activate or deactivate
                their accounts.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={managerSearch}
                onChange={(e) => setManagerSearch(e.target.value)}
                placeholder="Search manager name or email..."
                className="w-full rounded-xl border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex min-h-[200px] items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
            </div>
          ) : filteredManagers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-200 py-10 text-center text-sm text-gray-500">
              No store managers found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
                <thead>
                  <tr className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    <th className="py-2.5 pr-4">Manager</th>
                    <th className="py-2.5 pr-4">Assigned Store</th>
                    <th className="py-2.5 pr-4">Joined</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredManagers.map((manager, idx) => {
                    const id = getRecordId(manager) || String(idx);
                    const active = isUserActive(manager);
                    const storeName = storeByOwnerId.get(id) || '—';
                    const isSelf = currentUserId !== '' && id === currentUserId;
                    const busy = togglingUserId === id;

                    return (
                      <tr key={id} className="hover:bg-gray-50/70">
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-gray-900">
                            {manager.name || 'Unnamed Manager'}
                          </p>
                          <p className="text-xs text-gray-500">
                            {manager.email || '—'}
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-gray-700">{storeName}</td>
                        <td className="py-3 pr-4 text-xs text-gray-500">
                          {formatDate(manager.createdAt)}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              active
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            disabled={busy || isSelf}
                            onClick={() => handleToggleUserStatus(manager)}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                              active
                                ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {busy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : active ? (
                              <Ban className="h-3.5 w-3.5" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            {active ? 'Deactivate' : 'Activate'}
                          </button>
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

      {tab === 'users' && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-gray-900">
              All Users ({filteredUsers.length})
            </h2>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by name, email, or role..."
                className="w-full rounded-xl border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-200 py-10 text-center text-sm text-gray-500">
              No users match your search.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
                <thead>
                  <tr className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    <th className="py-2.5 pr-4">User</th>
                    <th className="py-2.5 pr-4">Role</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Joined</th>
                    <th className="py-2.5 text-right">Account</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredUsers.map((user, idx) => {
                    const id = getRecordId(user) || String(idx);
                    const isSelf = currentUserId !== '' && id === currentUserId;
                    const active = isUserActive(user);
                    const busy = togglingUserId === id;

                    return (
                      <tr key={id} className="hover:bg-gray-50/70">
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-gray-900">
                            {user.name || 'Unnamed User'}
                          </p>
                          <p className="text-xs text-gray-500">
                            {user.email || '—'}
                          </p>
                        </td>
                        <td className="py-3 pr-4">
                          <select
                            aria-label={`Role for ${user.email || 'user'}`}
                            disabled={isSelf}
                            value={normalizeRole(user.role)}
                            onChange={(e) =>
                              handleRoleChange(id, e.target.value as UserRole)
                            }
                            className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 disabled:bg-gray-100"
                          >
                            <option value="customer">Customer</option>
                            <option value="manager">Store Manager</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              active
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-xs text-gray-500">
                          {formatDate(user.createdAt)}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            disabled={isSelf || busy}
                            onClick={() => handleToggleUserStatus(user)}
                            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold disabled:opacity-50 ${
                              active
                                ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {busy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : active ? (
                              <Ban className="h-3.5 w-3.5" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            {isSelf
                              ? 'You'
                              : active
                              ? 'Deactivate'
                              : 'Activate'}
                          </button>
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

      {tab === 'stores' && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-base font-bold text-gray-900">
            All Grocery Stores ({stores.length})
          </h2>
          {stores.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-200 py-10 text-center text-sm text-gray-500">
              No stores found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
                <thead>
                  <tr className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    <th className="py-2.5 pr-4">Store</th>
                    <th className="py-2.5 pr-4">Owner / Manager</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {stores.map((store, idx) => {
                    const id = getRecordId(store) || String(idx);
                    const isActive = store.isActive !== false;
                    const owner =
                      readPersonLabel(store, [
                        'ownerName',
                        'owner',
                        'manager',
                        'ownerId',
                        'managerId',
                      ]) || '—';
                    return (
                      <tr key={id} className="hover:bg-gray-50/70">
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-gray-900">
                            {readStr(store, 'name') || 'Unnamed Store'}
                          </p>
                          <p className="text-xs text-gray-500">
                            {readStr(store, 'address') ||
                              readStr(store, 'description') ||
                              '—'}
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-gray-700">{owner}</td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleStore(store)}
                            className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                              isActive
                                ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {isActive ? (
                              <>
                                <Ban className="h-3.5 w-3.5" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Activate
                              </>
                            )}
                          </button>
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

      {tab === 'orders' && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-base font-bold text-gray-900">
            Platform Orders ({orders.length})
          </h2>
          {orders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-200 py-10 text-center text-sm text-gray-500">
              No orders have been placed yet.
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
                    <th className="py-2.5 pr-4 text-right">Amount</th>
                    <th className="py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {orders.map((order, idx) => {
                    const id = getRecordId(order) || String(idx);
                    const status = getOrderStatus(order);
                    const shipping = asRecord(asRecord(order).shippingAddress);
                    const customerLabel =
                      readStr(shipping, 'fullName') ||
                      readPersonLabel(order, ['customer', 'userId', 'user']) ||
                      'Customer';
                    return (
                      <tr key={id} className="hover:bg-gray-50/70">
                        <td className="py-3 pr-4 font-semibold text-gray-900">
                          {readStr(order, 'orderNumber') || `#${id.slice(-6)}`}
                        </td>
                        <td className="py-3 pr-4 text-gray-700">
                          {customerLabel}
                        </td>
                        <td className="py-3 pr-4 text-xs text-gray-500">
                          {formatDate(readStr(order, 'createdAt') || undefined)}
                        </td>
                        <td className="py-3 pr-4 capitalize text-gray-600">
                          {readStr(order, 'paymentStatus') || 'pending'}
                        </td>
                        <td className="py-3 pr-4 text-right font-semibold text-gray-900">
                          {formatBDT(getOrderTotal(order))}
                        </td>
                        <td className="py-3 text-right">
                          <select
                            aria-label={`Order status for ${id}`}
                            value={status}
                            onChange={(e) =>
                              handleOrderStatus(id, e.target.value)
                            }
                            className={`rounded-full border border-gray-200 px-3 py-1 text-xs font-semibold ${getOrderStatusBadge(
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

      {tab === 'transactions' && <AdminTransactionsTab />}

      {tab === 'categories' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateCategory}
            className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm lg:col-span-5"
          >
            <h2 className="text-base font-bold text-gray-900">
              Add New Category
            </h2>
            <div className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Category name (e.g. Organic Honey)"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
              />
              <textarea
                rows={3}
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Short description (optional)"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm outline-none focus:border-emerald-500 focus:bg-white"
              />
              <button
                type="submit"
                disabled={creatingCat}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {creatingCat ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Create Category
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm lg:col-span-7">
            <h2 className="text-base font-bold text-gray-900">
              Existing Categories ({categories.length})
            </h2>
            {categories.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-gray-200 py-8 text-center text-sm text-gray-500">
                No categories created yet.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-gray-100">
                {categories.map((cat, idx) => {
                  const id = getRecordId(cat) || String(idx);
                  const isEditing = editingCatId === id;
                  return (
                    <li key={id} className="py-3">
                      {isEditing ? (
                        <div className="space-y-2 rounded-xl bg-gray-50 p-3">
                          <input
                            type="text"
                            value={editCatName}
                            onChange={(e) => setEditCatName(e.target.value)}
                            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-emerald-500"
                          />
                          <input
                            type="text"
                            value={editCatDesc}
                            onChange={(e) => setEditCatDesc(e.target.value)}
                            placeholder="Description (optional)"
                            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-emerald-500"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingCatId(null)}
                              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                            >
                              <X className="h-3.5 w-3.5" />
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={savingCat}
                              onClick={() => handleSaveCategory(id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                            >
                              {savingCat ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Check className="h-3.5 w-3.5" />
                              )}
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-gray-900">
                              {cat.name}
                            </p>
                            {cat.description && (
                              <p className="text-xs text-gray-500">
                                {cat.description}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditCategory(cat)}
                              aria-label={`Edit ${cat.name}`}
                              className="rounded-lg border border-emerald-200 p-1.5 text-emerald-700 hover:bg-emerald-50"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCategory(cat)}
                              aria-label={`Delete ${cat.name}`}
                              className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'profile' && <AdminProfileTab />}
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminDashboardContent />
    </ProtectedRoute>
  );
}