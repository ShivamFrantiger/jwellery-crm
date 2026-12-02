'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency, formatTola } from '@/lib/pricing';
import type {
  DailyGoldReportRow,
  PurityBreakdownRow,
  ReportOrderRowDTO,
} from '@/lib/types';

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-stone-200 bg-stone-50/60 text-sm text-stone-500">
      {message}
    </div>
  );
}

function shortDate(ymd: string): string {
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  return `${parts[2]}/${parts[1]}`;
}

export function BusinessPulseChart({
  days,
  orders,
}: {
  days: DailyGoldReportRow[];
  orders: ReportOrderRowDTO[];
}) {
  const isSingleDay = days.length <= 1;

  const chartData = isSingleDay
    ? orders.slice(0, 10).map((o) => ({
        name: o.customer_name.split(' ')[0] || 'Order',
        orderValue: o.total_amount,
        received: o.total_settled,
        due: o.remaining_amount,
      }))
    : [...days]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((d) => ({
          name: shortDate(d.date),
          orderValue: d.total_order_value,
          received: d.total_advance_paid + d.total_old_gold_credit,
          due: d.total_remaining_balance,
        }));

  if (chartData.length === 0) {
    return <EmptyChart message="No transactions in this date range to chart." />;
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#57534e' }} />
          <YAxis
            tick={{ fontSize: 11, fill: '#57534e' }}
            tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
          />
          <Tooltip
            formatter={(val) => formatCurrency(Number(val ?? 0))}
            contentStyle={{
              borderRadius: '0.75rem',
              borderColor: '#e7e5e4',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="orderValue" name="Order Value" fill="#b45309" radius={[4, 4, 0, 0]} />
          <Bar dataKey="received" name="Paid + Old Gold" fill="#059669" radius={[4, 4, 0, 0]} />
          <Bar dataKey="due" name="Left to Pay" fill="#e11d48" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GoldComparisonChart({
  days,
  orders,
}: {
  days: DailyGoldReportRow[];
  orders: ReportOrderRowDTO[];
}) {
  const isSingleDay = days.length <= 1;

  const chartData = isSingleDay
    ? orders.slice(0, 10).map((o) => ({
        name: o.customer_name.split(' ')[0] || 'Order',
        ordered: o.total_gold_tola,
        oldGold: o.old_gold_tola,
      }))
    : [...days]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((d) => ({
          name: shortDate(d.date),
          ordered: d.requested_gold_tola,
          oldGold: d.old_gold_received_tola,
        }));

  if (chartData.length === 0) {
    return <EmptyChart message="No gold orders in this date range." />;
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#57534e' }} />
          <YAxis tick={{ fontSize: 11, fill: '#57534e' }} unit=" t" />
          <Tooltip
            formatter={(val) => `${formatTola(Number(val ?? 0))} tola`}
            contentStyle={{
              borderRadius: '0.75rem',
              borderColor: '#e7e5e4',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="ordered" name="Gold Ordered (tola)" fill="#d97706" radius={[4, 4, 0, 0]} />
          <Bar dataKey="oldGold" name="Old Gold Taken (tola)" fill="#059669" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PurityBreakdownChart({
  purityBreakdown,
}: {
  purityBreakdown: PurityBreakdownRow[];
}) {
  if (purityBreakdown.length === 0) {
    return <EmptyChart message="No purity data available for this range." />;
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={purityBreakdown}
          layout="vertical"
          margin={{ top: 8, right: 16, left: 10, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11, fill: '#57534e' }} unit=" t" />
          <YAxis
            type="category"
            dataKey="label"
            tick={{ fontSize: 12, fill: '#44403c', fontWeight: 600 }}
            width={48}
          />
          <Tooltip
            formatter={(val) => `${formatTola(Number(val ?? 0))} tola`}
            contentStyle={{
              borderRadius: '0.75rem',
              borderColor: '#e7e5e4',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="ordered_gold_tola" name="Ordered Gold" fill="#b45309" radius={[0, 4, 4, 0]} />
          <Bar dataKey="old_gold_tola" name="Old Gold Taken" fill="#10b981" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MoneyCollectionsChart({
  days,
  orders,
}: {
  days: DailyGoldReportRow[];
  orders: ReportOrderRowDTO[];
}) {
  const isSingleDay = days.length <= 1;

  const chartData = isSingleDay
    ? orders.slice(0, 10).map((o) => ({
        name: o.customer_name.split(' ')[0] || 'Order',
        cash: o.advance_amount,
        oldGold: o.total_old_gold_value,
        due: o.remaining_amount,
      }))
    : [...days]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((d) => ({
          name: shortDate(d.date),
          cash: d.total_advance_paid,
          oldGold: d.total_old_gold_credit,
          due: d.total_remaining_balance,
        }));

  if (chartData.length === 0) {
    return <EmptyChart message="No financial transactions in this date range." />;
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#57534e' }} />
          <YAxis
            tick={{ fontSize: 11, fill: '#57534e' }}
            tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
          />
          <Tooltip
            formatter={(val) => formatCurrency(Number(val ?? 0))}
            contentStyle={{
              borderRadius: '0.75rem',
              borderColor: '#e7e5e4',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="cash" stackId="a" name="Cash Paid" fill="#059669" />
          <Bar dataKey="oldGold" stackId="a" name="Old Gold Credit" fill="#d97706" />
          <Bar dataKey="due" stackId="a" name="Left to Get" fill="#e11d48" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CompositionDonutChart({
  slices,
  emptyMessage,
}: {
  slices: Array<{ name: string; value: number; color: string }>;
  emptyMessage: string;
}) {
  const nonZero = slices.filter((s) => s.value > 0);
  if (nonZero.length === 0) {
    return <EmptyChart message={emptyMessage} />;
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={nonZero}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={48}
            outerRadius={76}
            paddingAngle={3}
          >
            {nonZero.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(val) => formatCurrency(Number(val ?? 0))}
            contentStyle={{
              borderRadius: '0.75rem',
              borderColor: '#e7e5e4',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
