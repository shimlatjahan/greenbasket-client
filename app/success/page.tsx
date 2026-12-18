'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Package,
  ShoppingBag,
  Loader2,
} from 'lucide-react';
import { useCart } from '@/components/cart/CartContext';
import { apiFetch, formatBDT } from '@/lib/api';

function SuccessContent() {
  const searchParams = useSearchParams();
  const { clearCart } = useCart();
  const startedRef = useRef(false);

  const sessionId = searchParams.get('session_id') || '';
  const tranIdParam =
    searchParams.get('tran_id') || searchParams.get('tranId') || '';
  const orderIdParam =
    searchParams.get('orderId') || searchParams.get('order_id') || '';
  const method =
    searchParams.get('method') || (sessionId ? 'stripe' : 'sslcommerz');
  const amountParam = Number(searchParams.get('amount'));

  const [status, setStatus] = useState<'verifying' | 'verified' | 'error'>(
    method === 'stripe' ? 'verifying' : 'verified'
  );
  const [errorMsg, setErrorMsg] = useState('');
  const [verifiedOrderId, setVerifiedOrderId] = useState(orderIdParam);
  const [verifiedTranId, setVerifiedTranId] = useState(tranIdParam || sessionId);
  const [verifiedAmount, setVerifiedAmount] = useState(
    Number.isFinite(amountParam) ? amountParam : 0
  );

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    if (method !== 'stripe') {
      clearCart();
      return;
    }

    if (!sessionId) {
      setStatus('error');
      setErrorMsg('Stripe session ID is missing from the URL.');
      return;
    }

    apiFetch('/payments/stripe/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
      .then((res) => {
        const data = (res as { data?: Record<string, unknown> })?.data;
        if (typeof data?.orderId === 'string') setVerifiedOrderId(data.orderId);
        if (typeof data?.transactionId === 'string') {
          setVerifiedTranId(data.transactionId);
        }
        if (typeof data?.totalAmount === 'number') {
          setVerifiedAmount(data.totalAmount);
        }
        clearCart();
        setStatus('verified');
      })
      .catch((err) => {
        setStatus('error');
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Could not verify your Stripe payment.'
        );
      });
  }, [clearCart, method, sessionId]);

  if (status === 'verifying') {
    return (
      <div className="mx-auto flex min-h-[65vh] max-w-lg items-center px-4 py-16">
        <div className="w-full rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-emerald-600" />
          <h1 className="mt-5 text-xl font-extrabold text-gray-900">
            Verifying your Stripe payment...
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Please wait a moment while we confirm your order.
          </p>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="mx-auto flex min-h-[65vh] max-w-lg items-center px-4 py-16">
        <div className="w-full rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-sm">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-600">
            <AlertTriangle className="h-9 w-9" />
          </span>
          <h1 className="mt-5 text-2xl font-extrabold text-gray-900">
            Payment Verification Pending
          </h1>
          <p className="mt-2 text-sm text-gray-600">{errorMsg}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Package className="h-4 w-4" />
              Check Dashboard
            </Link>
            <Link
              href="/checkout"
              className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Back to Checkout
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-lg items-center px-4 py-16">
      <div className="w-full rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="h-9 w-9" />
        </span>

        <h1 className="mt-5 text-2xl font-extrabold text-gray-900">
          {method === 'cod' ? 'Order Confirmed!' : 'Payment Successful!'}
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          {method === 'cod'
            ? 'Your Cash on Delivery order has been received. Our store is preparing your groceries.'
            : method === 'stripe'
              ? 'Thank you! Your Stripe payment is verified and your order is confirmed.'
              : 'Thank you! Your payment succeeded and your order is confirmed.'}
        </p>

        {(verifiedOrderId || verifiedTranId || verifiedAmount > 0) && (
          <dl className="mt-6 space-y-3 rounded-2xl bg-emerald-50/70 p-4 text-left text-sm">
            {verifiedOrderId && (
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 whitespace-nowrap text-gray-600">
                  Order ID
                </dt>
                <dd className="min-w-0 break-all text-right font-mono text-xs font-semibold text-gray-900">
                  {verifiedOrderId}
                </dd>
              </div>
            )}
            {verifiedTranId && (
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 whitespace-nowrap text-gray-600">
                  {method === 'stripe' ? 'Stripe Session ID' : 'Transaction ID'}
                </dt>
                <dd className="min-w-0 break-all text-right font-mono text-xs font-semibold text-gray-900">
                  {verifiedTranId}
                </dd>
              </div>
            )}
            {verifiedAmount > 0 && (
              <div className="flex items-center justify-between gap-4">
                <dt className="shrink-0 whitespace-nowrap text-gray-600">
                  Amount
                </dt>
                <dd className="text-right font-bold text-emerald-700">
                  {formatBDT(verifiedAmount)}
                </dd>
              </div>
            )}
          </dl>
        )}

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            <Package className="h-4 w-4" />
            Go to Dashboard
          </Link>
          <Link
            href="/products"
            className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-5 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50"
          >
            <ShoppingBag className="h-4 w-4" />
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[55vh] items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
        </div>
      }
    >
      <SuccessContent />
    </Suspense>
  );
}