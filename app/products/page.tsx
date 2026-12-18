'use client';

import { FormEvent, Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Search,
  SlidersHorizontal,
  X,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  AlertCircle,
  PackageSearch,
  Leaf,
  Loader2,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import ProductCard from '@/components/product/ProductCard';
import type { Category, Product } from '@/types';

const CATEGORIES_ENDPOINT = '/categories';
const PRODUCTS_ENDPOINT = '/products';
const ITEMS_PER_PAGE = 12;

function extractArray<T>(payload: unknown, keys: string[]): T[] {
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

function extractPagination(
  payload: unknown,
  itemCount: number,
  currentPage: number,
  limit: number
): { total: number; totalPages: number } {
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    const meta =
      (obj.meta as Record<string, unknown> | undefined) ||
      (obj.pagination as Record<string, unknown> | undefined) ||
      ((obj.data && typeof obj.data === 'object'
        ? ((obj.data as Record<string, unknown>).meta as
            | Record<string, unknown>
            | undefined) ||
          ((obj.data as Record<string, unknown>).pagination as
            | Record<string, unknown>
            | undefined)
        : undefined) as Record<string, unknown> | undefined) ||
      obj;

    const totalRaw = Number(meta?.total ?? meta?.totalItems ?? meta?.count);
    const totalPagesRaw = Number(meta?.totalPages ?? meta?.pages);

    const total = Number.isFinite(totalRaw) && totalRaw >= 0 ? totalRaw : itemCount;
    const totalPages =
      Number.isFinite(totalPagesRaw) && totalPagesRaw > 0
        ? totalPagesRaw
        : Math.max(1, Math.ceil(total / limit));

    return { total, totalPages };
  }

  return {
    total: itemCount,
    totalPages: Math.max(currentPage, Math.ceil(itemCount / limit) || 1),
  };
}

function ProductsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const search = searchParams.get('search') || '';
  const category = searchParams.get('category') || '';
  const isOrganic = searchParams.get('isOrganic') === 'true';
  const inStock = searchParams.get('inStock') === 'true';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const sort = searchParams.get('sort') || 'newest';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const [searchInput, setSearchInput] = useState(search);
  const [minPriceInput, setMinPriceInput] = useState(minPrice);
  const [maxPriceInput, setMaxPriceInput] = useState(maxPrice);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSearchInput(search);
    setMinPriceInput(minPrice);
    setMaxPriceInput(maxPrice);
  }, [search, minPrice, maxPrice]);

  useEffect(() => {
    apiFetch(CATEGORIES_ENDPOINT)
      .then((res) => setCategories(extractArray<Category>(res, ['categories', 'items'])))
      .catch(() => setCategories([]));
  }, []);

  const updateParams = useCallback(
    (updates: Record<string, string | null>, resetPage = true) => {
      const next = new URLSearchParams(searchParams.toString());
      Object.entries(updates).forEach(([key, value]) => {
        if (!value) {
          next.delete(key);
        } else {
          next.set(key, value);
        }
      });
      if (resetPage) next.set('page', '1');
      const query = next.toString();
      router.replace(query ? `/products?${query}` : '/products', { scroll: true });
    },
    [router, searchParams]
  );

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams();
      query.set('page', String(page));
      query.set('limit', String(ITEMS_PER_PAGE));
      if (search.trim()) query.set('search', search.trim());
      if (category) query.set('category', category);
      if (isOrganic) query.set('isOrganic', 'true');
      if (inStock) query.set('inStock', 'true');
      if (minPrice) query.set('minPrice', minPrice);
      if (maxPrice) query.set('maxPrice', maxPrice);
      if (sort && sort !== 'newest') query.set('sort', sort);

      const res = await apiFetch(`${PRODUCTS_ENDPOINT}?${query.toString()}`);
      const list = extractArray<Product>(res, ['products', 'items']);
      const meta = extractPagination(res, list.length, page, ITEMS_PER_PAGE);

      setProducts(list);
      setTotal(meta.total);
      setTotalPages(meta.totalPages);
    } catch {
      setError('Could not load products. Make sure greenbasket-server is running.');
    } finally {
      setLoading(false);
    }
  }, [page, search, category, isOrganic, inStock, minPrice, maxPrice, sort]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    updateParams({ search: searchInput.trim() || null });
  };

  const handlePriceApply = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    updateParams({
      minPrice: minPriceInput.trim() || null,
      maxPrice: maxPriceInput.trim() || null,
    });
    setMobileFiltersOpen(false);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setMinPriceInput('');
    setMaxPriceInput('');
    router.replace('/products');
    setMobileFiltersOpen(false);
  };

  const hasActiveFilters = Boolean(
    search || category || isOrganic || inStock || minPrice || maxPrice || sort !== 'newest'
  );

  const visiblePages = (() => {
    const pages: number[] = [];
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, page + 2);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  })();

  const filterPanel = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-wider text-gray-900">
          Filters
        </h2>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Reset all
          </button>
        )}
      </div>

      <div>
        <h3 className="mb-2.5 text-sm font-semibold text-gray-800">Category</h3>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => {
              updateParams({ category: null });
              setMobileFiltersOpen(false);
            }}
            className={`rounded-xl px-3 py-2 text-left text-sm transition ${
              !category
                ? 'bg-emerald-600 font-semibold text-white'
                : 'text-gray-700 hover:bg-emerald-50 hover:text-emerald-700'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat._id}
              type="button"
              onClick={() => {
                updateParams({ category: cat._id });
                setMobileFiltersOpen(false);
              }}
              className={`rounded-xl px-3 py-2 text-left text-sm transition ${
                category === cat._id
                  ? 'bg-emerald-600 font-semibold text-white'
                  : 'text-gray-700 hover:bg-emerald-50 hover:text-emerald-700'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5 border-t border-gray-100 pt-5">
        <h3 className="text-sm font-semibold text-gray-800">Preferences</h3>
        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-700 transition hover:border-emerald-300">
          <input
            type="checkbox"
            checked={isOrganic}
            onChange={(e) =>
              updateParams({ isOrganic: e.target.checked ? 'true' : null })
            }
            className="h-4 w-4 rounded border-gray-300 accent-emerald-600"
          />
          <Leaf className="h-4 w-4 text-emerald-600" />
          <span>Organic Only</span>
        </label>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-700 transition hover:border-emerald-300">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) =>
              updateParams({ inStock: e.target.checked ? 'true' : null })
            }
            className="h-4 w-4 rounded border-gray-300 accent-emerald-600"
          />
          <span>In Stock Only</span>
        </label>
      </div>

      <form
        onSubmit={handlePriceApply}
        className="space-y-3 border-t border-gray-100 pt-5"
      >
        <h3 className="text-sm font-semibold text-gray-800">Price Range (৳)</h3>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            value={minPriceInput}
            onChange={(e) => setMinPriceInput(e.target.value)}
            placeholder="Min"
            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:bg-white"
          />
          <input
            type="number"
            min="0"
            value={maxPriceInput}
            onChange={(e) => setMaxPriceInput(e.target.value)}
            placeholder="Max"
            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:bg-white"
          />
        </div>
        <button
          type="submit"
          className="w-full rounded-full bg-emerald-600 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
        >
          Apply Price
        </button>
      </form>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-gray-200 pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
            GreenBasket Marketplace
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-gray-900">
            Shop Fresh Groceries
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            {loading
              ? 'Loading products...'
              : `Showing ${products.length} of ${total} products`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search items..."
              className="w-full rounded-full border border-gray-200 bg-white py-2 pl-9 pr-9 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  updateParams({ search: null });
                }}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </form>

          <select
            value={sort}
            onChange={(e) => updateParams({ sort: e.target.value })}
            aria-label="Sort products"
            className="rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 outline-none focus:border-emerald-500"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
          </select>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </button>
        </div>
      </div>

      {mobileFiltersOpen && (
        <div className="mt-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm lg:hidden">
          {filterPanel}
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-24 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
            {filterPanel}
          </div>
        </aside>

        <section className="lg:col-span-9">
          {error && (
            <div className="mb-6 flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={fetchProducts}
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-80 animate-pulse rounded-2xl bg-gray-200/70"
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <PackageSearch className="h-7 w-7" />
              </span>
              <h2 className="mt-4 text-lg font-bold text-gray-900">
                No products matched your filters
              </h2>
              <p className="mt-1 max-w-sm text-sm text-gray-500">
                Try clearing a filter or searching for another grocery item.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-5 rounded-full bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Clear All Filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateParams({ page: String(page - 1) }, false)}
                    className="inline-flex h-10 items-center gap-1 rounded-full border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 transition hover:border-emerald-300 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Prev
                  </button>

                  {visiblePages.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => updateParams({ page: String(p) }, false)}
                      className={`h-10 min-w-10 rounded-full px-3 text-sm font-semibold transition ${
                        p === page
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'border border-gray-200 bg-white text-gray-700 hover:border-emerald-300 hover:text-emerald-700'
                      }`}
                    >
                      {p}
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => updateParams({ page: String(page + 1) }, false)}
                    className="inline-flex h-10 items-center gap-1 rounded-full border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 transition hover:border-emerald-300 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[55vh] items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
        </div>
      }
    >
      <ProductsContent />
    </Suspense>
  );
}