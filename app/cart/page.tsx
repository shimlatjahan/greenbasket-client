'use client';

import Link from 'next/link';
import {
  ShoppingCart,
  Trash2,
  Minus,
  Plus,
  ArrowRight,
  ShoppingBag,
  Truck,
  Store,
} from 'lucide-react';
import { useCart } from '@/components/cart/CartContext';
import { formatBDT } from '@/lib/api';

const FREE_DELIVERY_THRESHOLD = 1000;
const DELIVERY_FEE = 60;
const FALLBACK_IMAGE =
  'https://placehold.co/300x300/ecfdf5/065f46?text=Item';

export default function CartPage() {
  const { items, totalItems, subtotal, updateQuantity, removeFromCart, clearCart } =
    useCart();

  const deliveryFee =
    subtotal === 0 || subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
  const grandTotal = subtotal + deliveryFee;
  const remainingForFree = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);
  const progressPercent = Math.min(
    100,
    Math.round((subtotal / FREE_DELIVERY_THRESHOLD) * 100)
  );

  if (items.length === 0) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
          <ShoppingCart className="h-8 w-8" />
        </span>
        <h1 className="mt-4 text-2xl font-extrabold text-gray-900">
          Your cart is empty
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          Looks like you haven&apos;t added any fresh groceries yet.
        </p>
        <Link
          href="/products"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
        >
          <ShoppingBag className="h-4 w-4" />
          Browse Shop
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">
            My Cart
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            {totalItems} {totalItems === 1 ? 'item' : 'items'} in your basket
          </p>
        </div>
        <button
          type="button"
          onClick={clearCart}
          className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-4 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear Cart
        </button>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-emerald-900">
              <Truck className="h-4 w-4 shrink-0 text-emerald-700" />
              {remainingForFree === 0 ? (
                <span>You&apos;ve unlocked <strong>Free Delivery</strong>!</span>
              ) : (
                <span>
                  Add <strong>{formatBDT(remainingForFree)}</strong> more for{' '}
                  <strong>Free Delivery</strong>.
                </span>
              )}
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-emerald-100">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {items.map((item) => {
            const hasDiscount =
              item.discountPrice > 0 && item.discountPrice < item.price;

            return (
              <div
                key={item.productId}
                className="flex flex-col gap-4 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
              >
                <Link
                  href={`/products/${item.productId}`}
                  className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-emerald-50"
                >
                  <img
                    src={item.image || FALLBACK_IMAGE}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      if (e.currentTarget.dataset.fallbackApplied !== 'true') {
                        e.currentTarget.dataset.fallbackApplied = 'true';
                        e.currentTarget.src = FALLBACK_IMAGE;
                      }
                    }}
                    className="h-full w-full object-cover"
                  />
                </Link>

                <div className="min-w-0 flex-1">
                  <Link
                    href={`/products/${item.productId}`}
                    className="text-base font-semibold text-gray-900 hover:text-emerald-700"
                  >
                    {item.title}
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                    <span className="inline-flex items-center gap-1">
                      <Store className="h-3.5 w-3.5 text-emerald-600" />
                      {item.storeName}
                    </span>
                    <span>{item.unit}</span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-sm font-bold text-emerald-700">
                      {formatBDT(item.effectivePrice)}
                    </span>
                    {hasDiscount && (
                      <span className="text-xs text-gray-400 line-through">
                        {formatBDT(item.price)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                  <div className="inline-flex items-center rounded-full border border-gray-200 bg-gray-50">
                    <button
                      type="button"
                      onClick={() =>
                        updateQuantity(item.productId, item.quantity - 1)
                      }
                      aria-label={`Decrease ${item.title} quantity`}
                      className="flex h-8 w-8 items-center justify-center text-gray-600 hover:text-emerald-700"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-bold text-gray-900">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      disabled={item.stock > 0 && item.quantity >= item.stock}
                      onClick={() =>
                        updateQuantity(item.productId, item.quantity + 1)
                      }
                      aria-label={`Increase ${item.title} quantity`}
                      className="flex h-8 w-8 items-center justify-center text-gray-600 hover:text-emerald-700 disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-gray-900">
                      {formatBDT(item.effectivePrice * item.quantity)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.productId)}
                      aria-label={`Remove ${item.title}`}
                      className="rounded-lg p-1.5 text-gray-400 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <aside className="lg:col-span-4">
          <div className="sticky top-24 rounded-3xl border border-gray-200/80 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900">Order Summary</h2>

            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between text-gray-600">
                <dt>Subtotal ({totalItems} items)</dt>
                <dd className="font-semibold text-gray-900">
                  {formatBDT(subtotal)}
                </dd>
              </div>
              <div className="flex justify-between text-gray-600">
                <dt>Delivery Fee</dt>
                <dd className="font-semibold text-emerald-700">
                  {deliveryFee === 0 ? 'Free' : formatBDT(deliveryFee)}
                </dd>
              </div>
              <div className="border-t border-gray-200 pt-3">
                <div className="flex justify-between text-base font-extrabold text-gray-900">
                  <dt>Total</dt>
                  <dd className="text-emerald-700">{formatBDT(grandTotal)}</dd>
                </div>
              </div>
            </dl>

            <Link
              href="/checkout"
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              Proceed to Checkout
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href="/products"
              className="mt-3 block text-center text-sm font-medium text-emerald-700 hover:underline"
            >
              Continue Shopping
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}