'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import {
  CreditCard,
  Banknote,
  MapPin,
  Phone,
  Mail,
  User as UserIcon,
  ShieldCheck,
  Loader2,
  ShoppingBag,
  ArrowLeft,
} from 'lucide-react';
import { toast } from 'sonner';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import { useCart } from '@/components/cart/CartContext';
import { useSession } from '@/lib/auth-client';
import { apiFetch, formatBDT } from '@/lib/api';

const ORDERS_ENDPOINT = '/orders';
const STRIPE_SESSION_ENDPOINT = '/payments/stripe/create-session';

const FREE_DELIVERY_THRESHOLD = 1000;
const DELIVERY_FEE = 60;

function extractGatewayUrl(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const obj = payload as Record<string, unknown>;
  const candidates = [
    obj.gatewayUrl,
    obj.url,
    obj.paymentUrl,
    obj.redirectUrl,
    obj.GatewayPageURL,
  ];
  for (const val of candidates) {
    if (typeof val === 'string' && val.startsWith('http')) return val;
  }
  if (obj.data) return extractGatewayUrl(obj.data);
  return '';
}

function extractOrderId(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const obj = payload as Record<string, unknown>;
  if (typeof obj.orderId === 'string') return obj.orderId;
  if (typeof obj._id === 'string') return obj._id;
  if (obj.order && typeof obj.order === 'object') {
    const o = obj.order as Record<string, unknown>;
    if (typeof o._id === 'string') return o._id;
    if (typeof o.orderNumber === 'string') return o.orderNumber;
  }
  if (obj.data) return extractOrderId(obj.data);
  return '';
}

function CheckoutContent() {
  const router = useRouter();
  const { data: session } = useSession();
  const { items, totalItems, subtotal, clearCart } = useCart();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Dhaka');
  const [postalCode, setPostalCode] = useState('');
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'stripe' | 'cod'>('stripe');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const user = session?.user;
    if (!user) return;
    setFullName((prev) => prev || user.name || '');
    setEmail((prev) => prev || user.email || '');
  }, [session]);

  const deliveryFee =
    subtotal === 0 || subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
  const grandTotal = subtotal + deliveryFee;

  if (items.length === 0) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
          <ShoppingBag className="h-8 w-8" />
        </span>
        <h1 className="mt-4 text-2xl font-extrabold text-gray-900">
          Nothing to check out
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          Add groceries to your cart before proceeding to checkout.
        </p>
        <Link
          href="/products"
          className="mt-6 rounded-full bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Browse Shop
        </Link>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!fullName.trim() || !phone.trim() || !address.trim() || !city.trim()) {
      toast.error('Please fill in all required delivery fields.');
      return;
    }

    if (phone.replace(/\D/g, '').length < 10) {
      toast.error('Please enter a valid phone number.');
      return;
    }

    setSubmitting(true);
    try {
      const orderPayload = {
        items: items.map((item) => ({
          productId: item.productId,
          product: item.productId,
          title: item.title,
          quantity: item.quantity,
          price: item.effectivePrice,
        })),
        shippingAddress: {
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          street: address.trim(),
          address: address.trim(),
          city: city.trim(),
          postalCode: postalCode.trim(),
        },
        paymentMethod,
        subtotal,
        deliveryFee,
        totalAmount: grandTotal,
        note: note.trim(),
      };

      const orderRes = await apiFetch(ORDERS_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload),
      });

      const orderId = extractOrderId(orderRes);

      if (paymentMethod === 'cod') {
        clearCart();
        toast.success('Order placed successfully with Cash on Delivery!');
        router.push(
          `/success?method=cod${
            orderId ? `&orderId=${encodeURIComponent(orderId)}` : ''
          }&amount=${grandTotal}`
        );
        return;
      }

      if (!orderId) {
        toast.error('Order created, but no order ID was returned by the server.');
        return;
      }

      const payRes = await apiFetch(STRIPE_SESSION_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId }),
      });

      const gatewayUrl = extractGatewayUrl(payRes);
      if (gatewayUrl) {
        toast.success('Redirecting to Stripe Checkout...');
        window.location.assign(gatewayUrl);
        return;
      }

      toast.error('Could not get Stripe Checkout URL from server.');
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Could not place order. Check server order/payment endpoints.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href="/cart"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-emerald-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Cart
      </Link>

      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-gray-900">
        Checkout
      </h1>
      <p className="mt-1 text-sm text-gray-600">
        Enter your delivery address and choose your payment method.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-3xl border border-gray-200/80 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900">
              Delivery Information
            </h2>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="co-name"
                  className="mb-1.5 block text-sm font-medium text-gray-700"
                >
                  Full Name *
                </label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="co-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Receiver full name"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="co-phone"
                  className="mb-1.5 block text-sm font-medium text-gray-700"
                >
                  Phone Number *
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="co-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="co-email"
                  className="mb-1.5 block text-sm font-medium text-gray-700"
                >
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="co-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="co-address"
                  className="mb-1.5 block text-sm font-medium text-gray-700"
                >
                  Street Address *
                </label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
                  <input
                    id="co-address"
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House, Road, Block, Area"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="co-city"
                  className="mb-1.5 block text-sm font-medium text-gray-700"
                >
                  City / District *
                </label>
                <input
                  id="co-city"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div>
                <label
                  htmlFor="co-postal"
                  className="mb-1.5 block text-sm font-medium text-gray-700"
                >
                  Postal Code (optional)
                </label>
                <input
                  id="co-postal"
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="1207"
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="co-note"
                  className="mb-1.5 block text-sm font-medium text-gray-700"
                >
                  Delivery Note (optional)
                </label>
                <textarea
                  id="co-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Any instructions for the delivery rider..."
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
                />
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-gray-200/80 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900">Payment Method</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('stripe')}
                className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                  paymentMethod === 'stripe'
                    ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-100'
                    : 'border-gray-200 bg-gray-50 hover:border-emerald-200'
                }`}
              >
                <CreditCard
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    paymentMethod === 'stripe'
                      ? 'text-emerald-700'
                      : 'text-gray-500'
                  }`}
                />
                <div>
                  <p className="text-sm font-semibold text-gray-900">
                    Stripe Online Card
                  </p>
                  <p className="text-xs text-gray-500">
                    Secure checkout in USD equivalent (Test Mode)
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('cod')}
                className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                  paymentMethod === 'cod'
                    ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-100'
                    : 'border-gray-200 bg-gray-50 hover:border-emerald-200'
                }`}
              >
                <Banknote
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    paymentMethod === 'cod'
                      ? 'text-emerald-700'
                      : 'text-gray-500'
                  }`}
                />
                <div>
                  <p className="text-sm font-semibold text-gray-900">
                    Cash on Delivery
                  </p>
                  <p className="text-xs text-gray-500">
                    Pay in cash at your doorstep
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>

        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-3xl border border-gray-200/80 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900">
              Order Summary ({totalItems} items)
            </h2>

            <ul className="mt-4 max-h-64 divide-y divide-gray-100 overflow-y-auto pr-1">
              {items.map((item) => (
                <li
                  key={item.productId}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-gray-900">
                      {item.title}
                    </p>
                    <p className="text-xs text-gray-500">
                      {item.quantity} × {formatBDT(item.effectivePrice)}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold text-gray-900">
                    {formatBDT(item.effectivePrice * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2.5 border-t border-gray-200 pt-4 text-sm">
              <div className="flex justify-between text-gray-600">
                <dt>Subtotal</dt>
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
              <div className="flex justify-between border-t border-gray-200 pt-3 text-base font-extrabold text-gray-900">
                <dt>Total Payable</dt>
                <dd className="text-emerald-700">{formatBDT(grandTotal)}</dd>
              </div>
            </dl>

            <button
              type="submit"
              disabled={submitting}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              {submitting
                ? 'Processing...'
                : paymentMethod === 'stripe'
                  ? `Pay ${formatBDT(grandTotal)} with Stripe`
                  : `Place Order (${formatBDT(grandTotal)})`}
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <ProtectedRoute>
      <CheckoutContent />
    </ProtectedRoute>
  );
}