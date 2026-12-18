'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Store,
  Package,
  ShoppingBag,
  Plus,
  Pencil,
  Trash2,
  AlertTriangle,
  RefreshCw,
  AlertCircle,
  Loader2,
  Search,
  X,
  Leaf,
  TrendingUp,
} from 'lucide-react';
import { toast } from 'sonner';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import { useSession } from '@/lib/auth-client';
import { formatRoleLabel } from '@/lib/auth-helpers';
import { apiFetch, formatBDT, getEffectivePrice } from '@/lib/api';
import {
  ORDER_STATUS_OPTIONS,
  extractArray,
  extractObject,
  formatDate,
  getOrderStatus,
  getOrderStatusBadge,
  getOrderTotal,
  getRecordId,
  type CategoryRecord,
  type OrderRecord,
  type StoreRecord,
} from '@/lib/dashboard-helpers';
import type { Product } from '@/types';

// Verify these paths match your greenbasket-server routes
const MANAGER_STATS_ENDPOINT = '/dashboard/manager';
const PRODUCTS_ENDPOINT = '/products';
const CATEGORIES_ENDPOINT = '/categories';
const STORE_ORDERS_ENDPOINT = '/orders/store-orders';
const ORDERS_BASE_ENDPOINT = '/orders';
const MY_STORE_ENDPOINT = '/stores/my-store'; const MY_PRODUCTS_ENDPOINT = '/products/my-products';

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

function ManagerDashboardContent() {
  const { data: session } = useSession();
  const user = session?.user;
  const userRole = (user as { role?: string } | undefined)?.role;

  const [tab, setTab] = useState<'overview' | 'products' | 'orders'>('overview');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [store, setStore] = useState<StoreRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setOrdersError(null);

    const [catRes, prodRes, orderRes, statsRes, storesRes] =
      await Promise.allSettled([
        apiFetch(CATEGORIES_ENDPOINT),
        apiFetch(`${MY_PRODUCTS_ENDPOINT}?limit=100`),
        apiFetch(STORE_ORDERS_ENDPOINT),
        apiFetch(MANAGER_STATS_ENDPOINT),
        apiFetch(MY_STORE_ENDPOINT),
      ]);

    if (catRes.status === 'fulfilled') {
      setCategories(extractArray<CategoryRecord>(catRes.value, ['categories', 'items']));
    }
    if (prodRes.status === 'fulfilled') {
      setProducts(extractArray<Product>(prodRes.value, ['products', 'items']));
    }
    if (orderRes.status === 'fulfilled') {
      setOrders(extractArray<OrderRecord>(orderRes.value, ['orders', 'items']));
    } else {
      setOrdersError(
        `Could not load store orders from ${STORE_ORDERS_ENDPOINT}. Adjust the endpoint constant if your server uses another path.`
      );
    }

    if (statsRes.status === 'fulfilled') {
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

  const openCreateForm = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      category: categories[0]?._id || categories[0]?.id || '',
    });
    setFormOpen(true);
    setTab('products');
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
    setFormOpen(true);
    setTab('products');
  };

  const handleSaveProduct = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Product title is required.');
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

    setSaving(true);
    try {
      const storeId = store ? getRecordId(store) : '';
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

      setFormOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      loadData();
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
      setProducts((prev) => prev.filter((p) => p._id !== product._id));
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
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const lowStockProducts = products.filter((p) => (p.stock ?? 0) <= 10);
  const filteredProducts = products.filter((p) =>
    p.title.toLowerCase().includes(search.trim().toLowerCase())
  );
  const totalRevenue = orders
    .filter((o) => getOrderStatus(o) !== 'cancelled')
    .reduce((sum, o) => sum + getOrderTotal(o), 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-emerald-100 bg-gradient-to-r from-emerald-50 to-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div>
          <span className="inline-block rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
            {formatRoleLabel(userRole)}
          </span>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            {store?.name || 'Store Manager Dashboard'}
          </h1>
          <p className="text-sm text-gray-500">
            {user?.name} • {user?.email}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
          <ShoppingBag className="h-6 w-6 text-emerald-600" />
          <p className="mt-3 text-sm font-medium text-gray-500">Products</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">
            {products.length}
          </p>
        </div>
        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
          <AlertTriangle className="h-6 w-6 text-amber-500" />
          <p className="mt-3 text-sm font-medium text-gray-500">Low Stock</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">
            {lowStockProducts.length}
          </p>
        </div>
        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
          <Package className="h-6 w-6 text-emerald-600" />
          <p className="mt-3 text-sm font-medium text-gray-500">Store Orders</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">
            {orders.length}
          </p>
        </div>
        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
          <TrendingUp className="h-6 w-6 text-emerald-600" />
          <p className="mt-3 text-sm font-medium text-gray-500">Revenue</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {formatBDT(totalRevenue)}
          </p>
        </div>
      </div>

      <div className="flex gap-2 border-b border-gray-200">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'products', label: `Products (${products.length})` },
          { id: 'orders', label: `Orders (${orders.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() =>
              setTab(item.id as 'overview' | 'products' | 'orders')
            }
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
            <h2 className="flex items-center gap-2 text-base font-bold text-gray-900">
              <Store className="h-5 w-5 text-emerald-600" />
              Store Summary
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              {store?.address ||
                store?.location ||
                'Manage your product stock, seasonal discounts, and order fulfillment from this panel.'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/products"
                className="rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                View Live Storefront
              </Link>
              <button
                type="button"
                onClick={openCreateForm}
                className="rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Add New Item
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 text-base font-bold text-gray-900">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Low Stock Alerts ({lowStockProducts.length})
            </h2>
            {lowStockProducts.length === 0 ? (
              <p className="mt-3 text-sm text-gray-500">
                All products have healthy stock levels.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-gray-100">
                {lowStockProducts.slice(0, 6).map((item) => (
                  <li
                    key={item._id}
                    className="flex items-center justify-between gap-2 py-2 text-sm"
                  >
                    <span className="truncate font-medium text-gray-800">
                      {item.title}
                    </span>
                    <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      {item.stock} left
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : tab === 'products' ? (
        <div className="space-y-5">
          {formOpen && (
            <form
              onSubmit={handleSaveProduct}
              className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-gray-900">
                  {editingId ? 'Edit Product' : 'Add New Product'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setEditingId(null);
                  }}
                  aria-label="Close form"
                  className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="sm:col-span-2 lg:col-span-1">
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Title *
                  </label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Fresh Organic Tomato"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                  >
                    <option value="">Select category</option>
                    {categories.map((cat) => {
                      const cid = getRecordId(cat);
                      return (
                        <option key={cid} value={cid}>
                          {cat.name}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Unit
                  </label>
                  <input
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    placeholder="kg / pack / liter"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Price (৳) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Discount Price (৳)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.discountPrice}
                    onChange={(e) =>
                      setForm({ ...form, discountPrice: e.target.value })
                    }
                    placeholder="Optional"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Stock *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Image URL
                  </label>
                  <input
                    type="url"
                    value={form.imageUrl}
                    onChange={(e) =>
                      setForm({ ...form, imageUrl: e.target.value })
                    }
                    placeholder="https://..."
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap gap-4 text-sm text-gray-700">
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.isOrganic}
                      onChange={(e) =>
                        setForm({ ...form, isOrganic: e.target.checked })
                      }
                      className="accent-emerald-600"
                    />
                    <Leaf className="h-4 w-4 text-emerald-600" />
                    Organic
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.isFeatured}
                      onChange={(e) =>
                        setForm({ ...form, isFeatured: e.target.checked })
                      }
                      className="accent-emerald-600"
                    />
                    Featured
                  </label>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="rounded-full border border-gray-200 px-5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-6 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    {editingId ? 'Save Changes' : 'Create Product'}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products..."
                className="w-full rounded-full border border-gray-200 bg-white py-2 pl-9 pr-4 text-sm outline-none focus:border-emerald-500"
              />
            </div>
            {!formOpen && (
              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Plus className="h-3.5 w-3.5" />
                New Product
              </button>
            )}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-gray-200/80 bg-white shadow-sm">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-gray-100 bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Tags</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-gray-500"
                    >
                      No products found.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((product) => {
                    const effective = getEffectivePrice(
                      product.price,
                      product.discountPrice
                    );
                    return (
                      <tr key={product._id} className="hover:bg-gray-50/60">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-gray-900">
                            {product.title}
                          </p>
                          <p className="text-xs text-gray-500">
                            {product.unit}
                          </p>
                        </td>
                        <td className="px-4 py-3 font-semibold text-emerald-700">
                          {formatBDT(effective)}
                          {product.discountPrice > 0 &&
                            product.discountPrice < product.price && (
                              <span className="ml-1.5 text-xs font-normal text-gray-400 line-through">
                                {formatBDT(product.price)}
                              </span>
                            )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              product.stock <= 0
                                ? 'bg-red-100 text-red-700'
                                : product.stock <= 10
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {product.stock}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div className="flex flex-wrap gap-1">
                            {product.isOrganic && (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                                Organic
                              </span>
                            )}
                            {product.isFeatured && (
                              <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-700">
                                Featured
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditForm(product)}
                              aria-label={`Edit ${product.title}`}
                              className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-emerald-50 hover:text-emerald-700"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(product)}
                              aria-label={`Delete ${product.title}`}
                              className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {ordersError && (
            <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
              <span>{ordersError}</span>
            </div>
          )}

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
                {orders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-gray-500"
                    >
                      No store orders available yet.
                    </td>
                  </tr>
                ) : (
                  orders.map((order, idx) => {
                    const id = getRecordId(order) || String(idx);
                    const status = getOrderStatus(order);
                    const customerName =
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
                        <td className="px-4 py-3 text-gray-700">
                          {customerName}
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-500">
                          {formatDate(order.createdAt)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-emerald-700">
                          {formatBDT(getOrderTotal(order))}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${getOrderStatusBadge(
                                status
                              )}`}
                            >
                              {status}
                            </span>
                            {getRecordId(order) && (
                              <select
                                value={status}
                                disabled={updatingOrderId === id}
                                onChange={(e) =>
                                  handleUpdateOrderStatus(id, e.target.value)
                                }
                                className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs outline-none focus:border-emerald-500"
                              >
                                {ORDER_STATUS_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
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