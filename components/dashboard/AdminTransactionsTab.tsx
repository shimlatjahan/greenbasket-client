'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CreditCard,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
  XCircle,
  RotateCcw,
} from 'lucide-react';
import { apiFetch, formatBDT } from '@/lib/api';
import { StatusBreakdownChart } from '@/components/dashboard/DashboardCharts';

type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded';
type PaymentMethod = 'cod' | 'sslcommerz' | 'stripe';

interface TransactionRow {
  _id: string;
  orderNumber: string;
  transactionId: string;
  valId?: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: string;
  paidAt?: string | null;
  createdAt: string;
}

interface StatusSummaryBucket {
  count: number;
  totalAmount: number;
}

interface TransactionsPayload {
  transactions: TransactionRow[];
  summary: Record<PaymentStatus, StatusSummaryBucket>;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const EMPTY_SUMMARY: Record<PaymentStatus, StatusSummaryBucket> = {
  pending: { count: 0, totalAmount: 0 },
  paid: { count: 0, totalAmount: 0 },
  failed: { count: 0, totalAmount: 0 },
  cancelled: { count: 0, totalAmount: 0 },
  refunded: { count: 0, totalAmount: 0 },
};

const PAYMENT_BADGES: Record<PaymentStatus, string> = {
  paid: 'bg-emerald-100 text-emerald-800',
  pending: 'bg-amber-100 text-amber-800',
  failed: 'bg-rose-100 text-rose-800',
  cancelled: 'bg-gray-200 text-gray-700',
  refunded: 'bg-indigo-100 text-indigo-800',
};

const METHOD_LABELS: Record<PaymentMethod, string> = {
  stripe: 'Stripe',
  sslcommerz: 'SSLCommerz',
  cod: 'Cash on Delivery',
};

const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

function formatShortDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function AdminTransactionsTab() {
  const [rows, setRows] = useState<TransactionRow[]>([]);
  const [summary, setSummary] =
    useState<Record<PaymentStatus, StatusSummaryBucket>>(EMPTY_SUMMARY);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [paymentStatus, setPaymentStatus] = useState<string>('all');
  const [paymentMethod, setPaymentMethod] = useState<string>('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '10',
      });
      if (paymentStatus !== 'all') params.set('paymentStatus', paymentStatus);
      if (paymentMethod !== 'all') params.set('paymentMethod', paymentMethod);
      if (search.trim()) params.set('search', search.trim());

      const res = await apiFetch<unknown>(
        `/dashboard/admin/transactions?${params.toString()}`
      );
      const envelope = res as {
        data?: Partial<TransactionsPayload>;
      } & Partial<TransactionsPayload>;
      const payload =
        envelope?.data && Array.isArray(envelope.data.transactions)
          ? envelope.data
          : envelope;

      setRows(Array.isArray(payload?.transactions) ? payload.transactions : []);
      setSummary({
        pending: payload?.summary?.pending ?? { count: 0, totalAmount: 0 },
        paid: payload?.summary?.paid ?? { count: 0, totalAmount: 0 },
        failed: payload?.summary?.failed ?? { count: 0, totalAmount: 0 },
        cancelled: payload?.summary?.cancelled ?? { count: 0, totalAmount: 0 },
        refunded: payload?.summary?.refunded ?? { count: 0, totalAmount: 0 },
      });
      setTotalPages(Math.max(1, Number(payload?.pagination?.totalPages ?? 1)));
      setTotal(Number(payload?.pagination?.total ?? 0));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load payment transactions.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, paymentStatus, paymentMethod, search]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const handleResetFilters = () => {
    setPaymentStatus('all');
    setPaymentMethod('all');
    setSearchInput('');
    setSearch('');
    setPage(1);
  };

  const statusCounts: Record<string, number> = {
    paid: summary.paid.count,
    pending: summary.pending.count,
    failed: summary.failed.count,
    cancelled: summary.cancelled.count,
    refunded: summary.refunded.count,
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-emerald-700">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Paid
            </span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {formatBDT(summary.paid.totalAmount)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {summary.paid.count} transactions
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-amber-600">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Pending
            </span>
            <Clock className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {formatBDT(summary.pending.totalAmount)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {summary.pending.count} transactions
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-rose-600">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Failed / Cancelled
            </span>
            <XCircle className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {formatBDT(
              summary.failed.totalAmount + summary.cancelled.totalAmount
            )}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {summary.failed.count + summary.cancelled.count} transactions
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-indigo-600">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Refunded
            </span>
            <RotateCcw className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {formatBDT(summary.refunded.totalAmount)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {summary.refunded.count} transactions
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-gray-900">
                <CreditCard className="h-5 w-5 text-emerald-600" />
                Payment Transactions
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">
                Showing {rows.length} of {total} matching transaction
                {total === 1 ? '' : 's'}
              </p>
            </div>
            <button
              type="button"
              onClick={loadTransactions}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="mt-4 flex flex-col gap-3 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Order #, transaction ID, customer name or phone..."
                className="w-full rounded-xl border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <select
              value={paymentStatus}
              onChange={(e) => {
                setPaymentStatus(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-emerald-500"
              aria-label="Filter by payment status"
            >
              <option value="all">All Statuses</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
              <option value="refunded">Refunded</option>
            </select>

            <select
              value={paymentMethod}
              onChange={(e) => {
                setPaymentMethod(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-emerald-500"
              aria-label="Filter by payment method"
            >
              <option value="all">All Methods</option>
              <option value="stripe">Stripe</option>
              <option value="sslcommerz">SSLCommerz</option>
              <option value="cod">Cash on Delivery</option>
            </select>

            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Filter
            </button>
            <button
              type="button"
              onClick={handleResetFilters}
              className="rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
            >
              Reset
            </button>
          </form>

          {error ? (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : loading ? (
            <div className="flex min-h-[220px] items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
            </div>
          ) : rows.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-gray-200 py-10 text-center text-sm text-gray-500">
              No transactions match your current filter.
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
                <thead>
                  <tr className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    <th className="py-2.5 pr-4">Order</th>
                    <th className="py-2.5 pr-4">Customer</th>
                    <th className="py-2.5 pr-4">Method</th>
                    <th className="py-2.5 pr-4">Payment</th>
                    <th className="py-2.5 pr-4">Order Status</th>
                    <th className="py-2.5 pr-4 text-right">Amount</th>
                    <th className="py-2.5 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {rows.map((tx) => (
                    <tr key={tx._id} className="hover:bg-gray-50/70">
                      <td className="py-3 pr-4 align-top">
                        <p className="font-semibold text-gray-900">
                          {tx.orderNumber}
                        </p>
                        <p
                          className="max-w-[160px] truncate text-xs text-gray-500"
                          title={tx.transactionId}
                        >
                          {tx.transactionId || 'N/A'}
                        </p>
                      </td>
                      <td className="py-3 pr-4 align-top">
                        <p className="font-medium text-gray-800">
                          {tx.customerName}
                        </p>
                        <p className="text-xs text-gray-500">
                          {tx.customerEmail || tx.customerPhone || '—'}
                        </p>
                      </td>
                      <td className="py-3 pr-4 align-top text-gray-700">
                        {METHOD_LABELS[tx.paymentMethod] || tx.paymentMethod}
                      </td>
                      <td className="py-3 pr-4 align-top">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            PAYMENT_BADGES[tx.paymentStatus] ||
                            'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {tx.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3 pr-4 align-top text-xs font-medium text-gray-600">
                        {ORDER_STATUS_LABELS[tx.orderStatus] || tx.orderStatus}
                      </td>
                      <td className="py-3 pr-4 align-top text-right font-semibold text-gray-900">
                        {formatBDT(tx.amount)}
                      </td>
                      <td className="py-3 align-top text-right text-xs text-gray-500">
                        {formatShortDate(tx.paidAt || tx.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 ? (
            <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4 text-xs text-gray-600">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 font-medium hover:bg-gray-50 disabled:opacity-50"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 font-medium hover:bg-gray-50 disabled:opacity-50"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <StatusBreakdownChart
          title="Payment Status Split"
          subtitle="All platform transactions"
          counts={statusCounts}
        />
      </div>
    </div>
  );
}