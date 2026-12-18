'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { Ban, ShoppingCart, ShoppingBag, Loader2 } from 'lucide-react';

function CancelContent() {
  const searchParams = useSearchParams();
  const tranId = searchParams.get('tran_id') || searchParams.get('tranId') || '';
  const orderId = searchParams.get('orderId') || searchParams.get('order_id') || '';

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-lg items-center px-4 py-16">
      <div className="w-full rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-600">
          <Ban className="h-9 w-9" />
        </span>

        <h1 className="mt-5 text-2xl font-extrabold text-gray-900">
          Payment Cancelled
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          You cancelled the online checkout. No money was charged, and your
          cart items are still safe.
        </p>

        {(orderId || tranId) && (
          <dl className="mt-6 space-y-2 rounded-2xl bg-amber-50/70 p-4 text-left text-sm">
            {orderId && (
              <div className="flex justify-between gap-2">
                <dt className="text-gray-600">Order ID</dt>
                <dd className="break-all font-semibold text-gray-900">
                  {orderId}
                </dd>
              </div>
            )}
            {tranId && (
              <div className="flex justify-between gap-2">
                <dt className="text-gray-600">Transaction ID</dt>
                <dd className="break-all font-semibold text-gray-900">
                  {tranId}
                </dd>
              </div>
            )}
          </dl>
        )}

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/checkout"
            className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            Return to Checkout
          </Link>
          <Link
            href="/cart"
            className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            <ShoppingCart className="h-4 w-4" />
            My Cart
          </Link>
          <Link
            href="/products"
            className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-5 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50"
          >
            <ShoppingBag className="h-4 w-4" />
            Shop
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function PaymentCancelPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[55vh] items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
        </div>
      }
    >
      <CancelContent />
    </Suspense>
  );
}