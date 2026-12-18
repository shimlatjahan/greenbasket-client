'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  Users,
  Store,
  Package,
  Tags,
  TrendingUp,
  Plus,
  Trash2,
  RefreshCw,
  AlertCircle,
  Loader2,
  Search,
  CheckCircle2,
  Ban,
} from 'lucide-react';
import { toast } from 'sonner';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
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

// Verify these paths match your greenbasket-server admin routes
const ADMIN_STATS_ENDPOINT = '/dashboard/admin';
const USERS_ENDPOINT = '/users';
const STORES_ENDPOINT = '/stores';
const ORDERS_ENDPOINT = '/orders';
const CATEGORIES_ENDPOINT = '/categories';

type AdminTab = 'overview' | 'users' | 'stores' | 'orders' | 'categories';

function AdminDashboardContent() {
  const { data: session } = useSession();
  const currentUser = session?.user;
  const currentUserId =
    (currentUser as { id?: string; _id?: string } | undefined)?.id ||
    (currentUser as { id?: string; _id?: string } | undefined)?._id ||
    '';

  const [tab, setTab] = useState<AdminTab>('overview');
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [stores, setStores] = useState<StoreRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [userSearch, setUserSearch] = useState('');

  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const nextWarnings: string[] = [];

    const [, usersRes, storesRes, ordersRes, catsRes] =
      await Promise.allSettled([
        apiFetch(ADMIN_STATS_ENDPOINT),
        apiFetch(USERS_ENDPOINT),
        apiFetch('/stores/admin/all'),
        apiFetch('/orders/store-orders'),
        apiFetch(CATEGORIES_ENDPOINT),
      ]);

    if (usersRes.status === 'fulfilled') {
      setUsers(extractArray<UserRecord>(usersRes.value, ['users', 'items']));
    } else {
      nextWarnings.push(`Users (${USERS_ENDPOINT})`);
    }

    if (storesRes.status === 'fulfilled') {
      setStores(extractArray<StoreRecord>(storesRes.value, ['stores', 'items']));
    } else {
      nextWarnings.push(`Stores (/stores/admin/all)`);
    }

    if (ordersRes.status === 'fulfilled') {
      setOrders(extractArray<OrderRecord>(ordersRes.value, ['orders', 'items']));
    } else {
      nextWarnings.push(`Orders (/orders/store-orders)`);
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
      toast.success(`Order updated to ${status}.`);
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

  const totalRevenue = orders
    .filter((o) => getOrderStatus(o) !== 'cancelled')
    .reduce((sum, o) => sum + getOrderTotal(o), 0);

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q)
    );
  });

  const adminCount = users.filter((u) => normalizeRole(u.role) === 'admin').length;
  const managerCount = users.filter((u) => normalizeRole(u.role) === 'manager').length;
  const customerCount = users.filter((u) => normalizeRole(u.role) === 'customer').length;
  const totalUsersSafe = Math.max(users.length, 1);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-emerald-100 bg-gradient-to-r from-emerald-50 to-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin Control Panel
          </span>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            Welcome, {currentUser?.name}
          </h1>
          <p className="text-sm text-gray-500">{currentUser?.email}</p>
        </div>

        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh Data
        </button>
      </div>

      {warnings.length > 0 && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Check backend routes for: <strong>{warnings.join(', ')}</strong>.
          </span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
          <Users className="h-6 w-6 text-emerald-600" />
          <p className="mt-3 text-sm font-medium text-gray-500">Total Users</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{users.length}</p>
        </div>
        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
          <Store className="h-6 w-6 text-emerald-600" />
          <p className="mt-3 text-sm font-medium text-gray-500">Stores</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{stores.length}</p>
        </div>
        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
          <Package className="h-6 w-6 text-emerald-600" />
          <p className="mt-3 text-sm font-medium text-gray-500">All Orders</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{orders.length}</p>
        </div>
        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
          <TrendingUp className="h-6 w-6 text-emerald-600" />
          <p className="mt-3 text-sm font-medium text-gray-500">Revenue</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {formatBDT(totalRevenue)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-gray-200">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'users', label: `Users (${users.length})` },
          { id: 'stores', label: `Stores (${stores.length})` },
          { id: 'orders', label: `Orders (${orders.length})` },
          { id: 'categories', label: `Categories (${categories.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as AdminTab)}
            className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              tab === item.id
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
        </div>
      ) : tab === 'overview' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-gray-900">
              User Role Breakdown
            </h2>
            <div className="mt-5 space-y-4 text-sm">
              {[
                { label: 'Customers', count: customerCount, color: 'bg-emerald-500' },
                { label: 'Store Managers', count: managerCount, color: 'bg-amber-500' },
                { label: 'Admins', count: adminCount, color: 'bg-sky-600' },
              ].map((row) => (
                <div key={row.label}>
                  <div className="mb-1 flex justify-between">
                    <span className="font-medium text-gray-700">{row.label}</span>
                    <span className="font-bold text-gray-900">{row.count}</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
                    <div
                      className={`h-full rounded-full ${row.color}`}
                      style={{
                        width: `${Math.round((row.count / totalUsersSafe) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-gray-900">Recent Orders</h2>
            {orders.length === 0 ? (
              <p className="mt-3 text-sm text-gray-500">No orders yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-gray-100">
                {orders.slice(0, 5).map((order, idx) => {
                  const id = getRecordId(order) || String(idx);
                  const status = getOrderStatus(order);
                  return (
                    <li
                      key={id}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-gray-900">
                          #{order.orderNumber || id.slice(-6).toUpperCase()}
                        </p>
                        <p className="text-xs text-gray-500">
                          {formatDate(order.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${getOrderStatusBadge(
                            status
                          )}`}
                        >
                          {status}
                        </span>
                        <span className="font-bold text-emerald-700">
                          {formatBDT(getOrderTotal(order))}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      ) : tab === 'users' ? (
        <div className="space-y-4">
          <div className="relative max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search users..."
              className="w-full rounded-full border border-gray-200 bg-white py-2 pl-9 pr-4 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          <div className="overflow-x-auto rounded-2xl border border-gray-200/80 bg-white shadow-sm">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-gray-100 bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredUsers.map((u, idx) => {
                  const id = getRecordId(u) || String(idx);
                  const role = normalizeRole(u.role);
                  const isSelf = id === currentUserId;
                  return (
                    <tr key={id} className="hover:bg-gray-50/60">
                      <td className="px-4 py-3 font-semibold text-gray-900">
                        {u.name || 'User'}
                      </td>
                      <td className="px-4 py-3 text-gray-600">{u.email || '—'}</td>
                      <td className="px-4 py-3">
                        <select
                          value={role}
                          disabled={isSelf || !getRecordId(u)}
                          onChange={(e) =>
                            handleRoleChange(id, e.target.value as UserRole)
                          }
                          className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium outline-none focus:border-emerald-500 disabled:opacity-60"
                        >
                          <option value="customer">Customer</option>
                          <option value="manager">Store Manager</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500">
                        {formatDate(u.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'stores' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stores.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-500">
              No stores found.
            </div>
          ) : (
            stores.map((store, idx) => {
              const id = getRecordId(store) || String(idx);
              const isActive = store.isActive !== false;
              return (
                <div
                  key={id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-gray-900">
                        {store.name || 'Store'}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isActive
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-gray-500">
                      {store.address || store.location || store.city || 'No address listed'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleStore(store)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                      isActive
                        ? 'border-red-200 text-red-600 hover:bg-red-50'
                        : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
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
                </div>
              );
            })
          )}
        </div>
      ) : tab === 'orders' ? (
        <div className="overflow-x-auto rounded-2xl border border-gray-200/80 bg-white shadow-sm">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-gray-100 bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {orders.map((order, idx) => {
                const id = getRecordId(order) || String(idx);
                const status = getOrderStatus(order);
                const customer =
                  order.shippingAddress?.fullName ||
                  (typeof order.user === 'object' && order.user !== null
                    ? order.user.name
                    : '') ||
                  'Customer';
                return (
                  <tr key={id} className="hover:bg-gray-50/60">
                    <td className="px-4 py-3 font-semibold text-gray-900">
                      #{order.orderNumber || id.slice(-6).toUpperCase()}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{customer}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {formatDate(order.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-emerald-700">
                      {formatBDT(getOrderTotal(order))}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={status}
                        onChange={(e) => handleOrderStatus(id, e.target.value)}
                        className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium capitalize outline-none focus:border-emerald-500"
                      >
                        {ORDER_STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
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
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateCategory}
            className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm lg:col-span-5"
          >
            <h2 className="flex items-center gap-2 text-base font-bold text-gray-900">
              <Tags className="h-5 w-5 text-emerald-600" />
              Add Category
            </h2>
            <div className="mt-4 space-y-3">
              <input
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Category name (e.g. Organic Honey)"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
              />
              <textarea
                rows={2}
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
            <ul className="mt-4 divide-y divide-gray-100">
              {categories.map((cat, idx) => {
                const id = getRecordId(cat) || String(idx);
                return (
                  <li
                    key={id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-gray-900">
                        {cat.name}
                      </p>
                      {cat.description && (
                        <p className="text-xs text-gray-500">{cat.description}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat)}
                      aria-label={`Delete ${cat.name}`}
                      className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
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