'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Leaf,
  Star,
  Store,
  ShoppingCart,
  Minus,
  Plus,
  Truck,
  ShieldCheck,
  Zap,
  Loader2,
  AlertCircle,
  MessageSquarePlus,
} from 'lucide-react';
import { toast } from 'sonner';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import { apiFetch, formatBDT, getEffectivePrice } from '@/lib/api';
import { useCart } from '@/components/cart/CartContext';
import ProductCard from '@/components/product/ProductCard';
import type { Product } from '@/types';

const PRODUCTS_ENDPOINT = '/products';
const FALLBACK_IMAGE =
  'https://placehold.co/800x600/ecfdf5/065f46?text=GreenBasket';

type DetailedProduct = Product & {
  description?: string;
  origin?: string;
  tags?: string[];
};

interface ReviewItem {
  _id?: string;
  userName?: string;
  user?: { name?: string };
  rating: number;
  comment: string;
  createdAt?: string;
}

function extractProduct(payload: unknown): DetailedProduct | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;
  if (obj.product && typeof obj.product === 'object') {
    return obj.product as DetailedProduct;
  }
  if (obj.data && typeof obj.data === 'object') {
    const inner = obj.data as Record<string, unknown>;
    if (inner.product && typeof inner.product === 'object') {
      return inner.product as DetailedProduct;
    }
    if ('_id' in inner) return inner as unknown as DetailedProduct;
  }
  if ('_id' in obj) return obj as unknown as DetailedProduct;
  return null;
}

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

function getStoreName(product: DetailedProduct): string {
  if (typeof product.store === 'object' && product.store?.name) {
    return product.store.name;
  }
  if (typeof product.storeId === 'object' && product.storeId?.name) {
    return product.storeId.name;
  }
  return 'GreenBasket Fresh Hub';
}

function getCategoryInfo(product: DetailedProduct): { id: string; name: string } {
  if (typeof product.category === 'object' && product.category !== null) {
    const cat = product.category as { _id?: string; name?: string };
    return { id: cat._id || '', name: cat.name || 'Grocery' };
  }
  return { id: typeof product.category === 'string' ? product.category : '', name: 'Grocery' };
}

function ProductDetailsContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { addToCart } = useCart();

  const productId = params?.id || '';

  const [product, setProduct] = useState<DetailedProduct | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [selectedImgIdx, setSelectedImgIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProduct = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`${PRODUCTS_ENDPOINT}/${productId}`);
      const item = extractProduct(res);
      if (!item) {
        setError('Product not found.');
        return;
      }

      setProduct(item);
      setSelectedImgIdx(0);
      setQuantity(1);

      const catInfo = getCategoryInfo(item);
      const relatedUrl = catInfo.id
        ? `${PRODUCTS_ENDPOINT}?category=${catInfo.id}&limit=5`
        : `${PRODUCTS_ENDPOINT}?limit=5`;

      apiFetch(relatedUrl)
        .then((relRes) => {
          const list = extractArray<Product>(relRes, ['products', 'items']);
          setRelated(list.filter((p) => p._id !== item._id).slice(0, 4));
        })
        .catch(() => setRelated([]));

      apiFetch(`/reviews/product/${productId}`)
        .then((revRes) => {
          setReviews(extractArray<ReviewItem>(revRes, ['reviews', 'items']));
        })
        .catch(() => setReviews([]));
    } catch {
      setError('Could not load this product. Please check the URL or API server.');
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  const handleReviewSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const comment = reviewComment.trim();
    if (!comment) {
      toast.error('Please write a short review comment.');
      return;
    }

    setSubmittingReview(true);
    try {
      await apiFetch('/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, rating: reviewRating, comment }),
      });
      toast.success('Thank you for your review!');
      setReviewComment('');
      setReviewRating(5);
      loadProduct();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Could not submit review right now.'
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
        <p className="text-sm text-gray-600">Loading product details...</p>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto flex min-h-[55vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <AlertCircle className="h-7 w-7" />
        </span>
        <h1 className="mt-4 text-xl font-bold text-gray-900">
          {error || 'Product not found'}
        </h1>
        <Link
          href="/products"
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Shop
        </Link>
      </div>
    );
  }

  const images =
    product.images && product.images.length > 0 ? product.images : [FALLBACK_IMAGE];
  const activeImage = images[selectedImgIdx] || FALLBACK_IMAGE;
  const effectivePrice = getEffectivePrice(product.price, product.discountPrice);
  const hasDiscount =
    product.discountPrice > 0 && product.discountPrice < product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.price - product.discountPrice) / product.price) * 100)
    : 0;
  const catInfo = getCategoryInfo(product);
  const storeName = getStoreName(product);
  const isOutOfStock = product.stock <= 0;

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <Link
          href="/products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 transition hover:text-emerald-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Shop
        </Link>
      </div>

      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-6">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl border border-gray-200 bg-emerald-50 shadow-sm">
            <img
              key={activeImage}
              src={activeImage}
              alt={product.title}
              referrerPolicy="no-referrer"
              onError={(e) => {
                if (e.currentTarget.dataset.fallbackApplied !== 'true') {
                  e.currentTarget.dataset.fallbackApplied = 'true';
                  e.currentTarget.src = FALLBACK_IMAGE;
                }
              }}
              className="h-full w-full object-cover"
            />
            <div className="absolute left-4 top-4 flex flex-wrap gap-2">
              {product.isOrganic && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white shadow-sm">
                  <Leaf className="h-3.5 w-3.5" />
                  Organic
                </span>
              )}
              {hasDiscount && (
                <span className="rounded-full bg-amber-500 px-3 py-1 text-xs font-semibold text-white shadow-sm">
                  -{discountPercent}% OFF
                </span>
              )}
            </div>
          </div>

          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImgIdx(idx)}
                  className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                    idx === selectedImgIdx
                      ? 'border-emerald-600 ring-2 ring-emerald-100'
                      : 'border-gray-200 opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img}
                    alt={`${product.title} view ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              href={catInfo.id ? `/products?category=${catInfo.id}` : '/products'}
              className="rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              {catInfo.name}
            </Link>
            <span className="rounded-full bg-gray-100 px-3 py-1 font-medium text-gray-600">
              {product.unit}
            </span>
            {isOutOfStock ? (
              <span className="rounded-full bg-red-100 px-3 py-1 font-semibold text-red-700">
                Out of Stock
              </span>
            ) : (
              <span className="rounded-full bg-emerald-100 px-3 py-1 font-semibold text-emerald-800">
                In Stock ({product.stock} left)
              </span>
            )}
          </div>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-gray-900 sm:text-3xl">
            {product.title}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-gray-600">
            <span className="inline-flex items-center gap-1.5">
              <Store className="h-4 w-4 text-emerald-600" />
              <strong className="font-medium text-gray-800">{storeName}</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <strong className="text-gray-900">
                {(product.averageRating ?? 0).toFixed(1)}
              </strong>
              <span>({product.reviewCount ?? reviews.length} reviews)</span>
            </span>
          </div>

          <div className="mt-6 flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-emerald-700">
              {formatBDT(effectivePrice)}
            </span>
            {hasDiscount && (
              <span className="text-lg text-gray-400 line-through">
                {formatBDT(product.price)}
              </span>
            )}
            <span className="text-sm text-gray-500">/ {product.unit}</span>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-gray-600 sm:text-base">
            {product.description ||
              'Freshly sourced quality grocery item carefully packed and delivered to your doorstep by GreenBasket.'}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-4">
            <div className="inline-flex items-center rounded-full border border-gray-200 bg-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={isOutOfStock || quantity <= 1}
                aria-label="Decrease quantity"
                className="flex h-11 w-11 items-center justify-center text-gray-600 hover:text-emerald-700 disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center text-sm font-bold text-gray-900">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() =>
                  setQuantity((q) => Math.min(product.stock || 1, q + 1))
                }
                disabled={isOutOfStock || quantity >= product.stock}
                aria-label="Increase quantity"
                className="flex h-11 w-11 items-center justify-center text-gray-600 hover:text-emerald-700 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => addToCart(product, quantity)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              <ShoppingCart className="h-4 w-4" />
              {isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
            </button>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => {
                addToCart(product, quantity);
                router.push('/cart');
              }}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-6 py-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Zap className="h-4 w-4" />
              Buy Now
            </button>
          </div>

          <div className="mt-8 grid gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4 sm:grid-cols-2">
            <div className="flex items-start gap-2.5 text-sm text-gray-700">
              <Truck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="font-semibold text-gray-900">Fast Delivery</p>
                <p className="text-xs text-gray-600">
                  ৳60 flat rate, free over ৳1,000
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 text-sm text-gray-700">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="font-semibold text-gray-900">Safe Payment</p>
                <p className="text-xs text-gray-600">
                  Stripe &amp; Cash on Delivery
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="grid gap-8 border-t border-gray-200 pt-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 className="text-xl font-bold text-gray-900">
            Customer Reviews ({reviews.length})
          </h2>

          {reviews.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500">
              No reviews yet. Be the first to review this product!
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {reviews.map((rev, idx) => (
                <div
                  key={rev._id || idx}
                  className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-gray-900">
                      {rev.userName || rev.user?.name || 'Verified Customer'}
                    </p>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, starIdx) => (
                        <Star
                          key={starIdx}
                          className={`h-3.5 w-3.5 ${
                            starIdx < rev.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-gray-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-gray-600">{rev.comment}</p>
                  {rev.createdAt && (
                    <p className="mt-2 text-[11px] text-gray-400">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <form
            onSubmit={handleReviewSubmit}
            className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm"
          >
            <h3 className="flex items-center gap-2 text-base font-bold text-gray-900">
              <MessageSquarePlus className="h-5 w-5 text-emerald-600" />
              Write a Review
            </h3>

            <div className="mt-4">
              <span className="mb-1.5 block text-xs font-semibold uppercase text-gray-500">
                Your Rating
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setReviewRating(value)}
                    aria-label={`Rate ${value} stars`}
                    className="p-0.5"
                  >
                    <Star
                      className={`h-6 w-6 transition ${
                        value <= reviewRating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-gray-300 hover:text-amber-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <label
                htmlFor="review-comment"
                className="mb-1.5 block text-xs font-semibold uppercase text-gray-500"
              >
                Comment
              </label>
              <textarea
                id="review-comment"
                rows={4}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share quality, freshness, or delivery experience..."
                className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <button
              type="submit"
              disabled={submittingReview}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {submittingReview && <Loader2 className="h-4 w-4 animate-spin" />}
              Submit Review
            </button>
          </form>
        </div>
      </section>

      {related.length > 0 && (
        <section className="border-t border-gray-200 pt-10">
          <h2 className="text-xl font-bold text-gray-900">Related Products</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item._id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function ProductDetailsPage() {
  return (
    <ProtectedRoute>
      <ProductDetailsContent />
    </ProtectedRoute>
  );
}