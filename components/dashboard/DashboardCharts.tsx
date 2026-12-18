'use client';

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

const TAKA = '\u09F3';

const STATUS_COLORS: Record<string, string> = {
  pending: '#f59e0b',
  confirmed: '#3b82f6',
  processing: '#8b5cf6',
  shipped: '#06b6d4',
  delivered: '#10b981',
  cancelled: '#ef4444',
  available: '#10b981',
  low: '#f59e0b',
  out: '#ef4444',
  paid: '#10b981',
  failed: '#ef4444',
  refunded: '#6366f1',
};

const FALLBACK_COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#06b6d4', '#ef4444'];

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

function formatCurrency(val: unknown): string {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num)) return `${TAKA}0`;
  return `${TAKA}${Math.round(num).toLocaleString('en-US')}`;
}

export interface TrendPoint {
  label: string;
  revenue: number;
  orders?: number;
}

export function RevenueTrendChart({
  title,
  subtitle,
  data,
}: {
  title: string;
  subtitle?: string;
  data: TrendPoint[];
}) {
  return (
    <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm">
      <div className="mb-4">
        <h3 className="text-base font-bold text-gray-900">{title}</h3>
        {subtitle ? <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p> : null}
      </div>
      {data.length === 0 ? (
        <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-gray-200 text-sm text-gray-500">
          No trend data available yet.
        </div>
      ) : (
        <div className="h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
            <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="gbRevenueGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#6b7280' }} />
              <YAxis
                tick={{ fontSize: 12, fill: '#6b7280' }}
                tickFormatter={(v) => `${TAKA}${Number(v).toLocaleString('en-US')}`}
                width={68}
              />
              <Tooltip
                formatter={(value, name) =>
                  String(name).toLowerCase() === 'orders'
                    ? [String(value ?? 0), 'Orders']
                    : [formatCurrency(value), 'Revenue']
                }
                contentStyle={{
                  borderRadius: '12px',
                  borderColor: '#e5e7eb',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                name="Revenue"
                stroke="#059669"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#gbRevenueGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function StatusBreakdownChart({
  title,
  subtitle,
  counts,
}: {
  title: string;
  subtitle?: string;
  counts: Record<string, number>;
}) {
  const data = Object.entries(counts)
    .filter(([, value]) => Number(value) > 0)
    .map(([key, value]) => ({
      key,
      name: STATUS_LABELS[key] || key.charAt(0).toUpperCase() + key.slice(1),
      value: Number(value),
    }));

  return (
    <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm">
      <div className="mb-4">
        <h3 className="text-base font-bold text-gray-900">{title}</h3>
        {subtitle ? <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p> : null}
      </div>
      {data.length === 0 ? (
        <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-gray-200 text-sm text-gray-500">
          No status records yet.
        </div>
      ) : (
        <div className="h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="48%"
                innerRadius={52}
                outerRadius={82}
                paddingAngle={3}
              >
                {data.map((entry, idx) => (
                  <Cell
                    key={entry.key}
                    fill={
                      STATUS_COLORS[entry.key.toLowerCase()] ||
                      FALLBACK_COLORS[idx % FALLBACK_COLORS.length]
                    }
                  />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  borderRadius: '12px',
                  borderColor: '#e5e7eb',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export interface MetricBarItem {
  name: string;
  value: number;
  colorKey?: string;
}

export function MetricBarChart({
  title,
  subtitle,
  data,
  valueLabel = 'Count',
  isCurrency = false,
}: {
  title: string;
  subtitle?: string;
  data: MetricBarItem[];
  valueLabel?: string;
  isCurrency?: boolean;
}) {
  const cleanData = data.map((item) => ({
    ...item,
    shortName: item.name.length > 18 ? `${item.name.slice(0, 16)}..` : item.name,
  }));

  const hasPositive = cleanData.some((item) => Number(item.value) > 0);

  return (
    <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm">
      <div className="mb-4">
        <h3 className="text-base font-bold text-gray-900">{title}</h3>
        {subtitle ? <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p> : null}
      </div>
      {!hasPositive ? (
        <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-gray-200 text-sm text-gray-500">
          No data to chart yet.
        </div>
      ) : (
        <div className="h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
            <BarChart data={cleanData} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
              <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: '#6b7280' }} />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 12, fill: '#6b7280' }}
                tickFormatter={(v) =>
                  isCurrency ? `${TAKA}${Number(v).toLocaleString('en-US')}` : String(v)
                }
                width={isCurrency ? 68 : 40}
              />
              <Tooltip
                formatter={(value) => [
                  isCurrency ? formatCurrency(value) : String(value ?? 0),
                  valueLabel,
                ]}
                labelFormatter={(_label, payload) => {
                  const first = Array.isArray(payload) ? payload[0] : undefined;
                  const orig = first && typeof first === 'object' && 'payload' in first
                    ? (first.payload as { name?: string })
                    : undefined;
                  return orig?.name || String(_label ?? '');
                }}
                contentStyle={{
                  borderRadius: '12px',
                  borderColor: '#e5e7eb',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={48}>
                {cleanData.map((entry, idx) => (
                  <Cell
                    key={entry.name}
                    fill={
                      (entry.colorKey && STATUS_COLORS[entry.colorKey]) ||
                      FALLBACK_COLORS[idx % FALLBACK_COLORS.length]
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}