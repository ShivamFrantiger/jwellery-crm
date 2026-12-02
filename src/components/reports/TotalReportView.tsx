'use client';

import Link from 'next/link';
import { formatDisplayDate } from '@/lib/date';
import { ORDER_STATUS_META } from '@/lib/order-status';
import { formatCurrency, formatTola, tolaToGrams } from '@/lib/pricing';
import type { FullShopReportResponse } from '@/lib/types';
import { StatusBadge } from '../StatusBadge';
import { BusinessPulseChart } from './ReportCharts';

export function TotalReportView({ data }: { data: FullShopReportResponse }) {
  const { summary: s, days, orders, statusBreakdown } = data;
  const goldCoveragePct =
    s.total_gold_ordered_tola > 0
      ? Math.min(
          100,
          Math.round((s.total_old_gold_given_tola / s.total_gold_ordered_tola) * 100)
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* 4 Hero KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-stone-500">
            Total Transactions
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-stone-900">
            {s.total_orders} order{s.total_orders === 1 ? '' : 's'}
          </div>
          <div className="mt-1 text-xs text-stone-500">
            {s.total_pieces} piece(s) · Avg {formatCurrency(s.avg_order_value)}
          </div>
          {(s.quote_requests_count > 0 || s.cancelled_orders_count > 0) && (
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
              {s.quote_requests_count > 0 && (
                <span className="rounded-full bg-violet-50 px-2 py-0.5 font-medium text-violet-700">
                  {s.quote_requests_count} quote awaiting
                </span>
              )}
              {s.cancelled_orders_count > 0 && (
                <span className="rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
                  {s.cancelled_orders_count} cancelled
                </span>
              )}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-stone-500">
            Total Order Value &amp; Paid
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-stone-900">
            {formatCurrency(s.total_order_value)}
          </div>
          <div className="mt-1 text-xs text-emerald-700 font-medium">
            Paid + Old Gold: {formatCurrency(s.total_settled)} ({s.collection_rate_pct}%)
          </div>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-xs">
          <div className="text-xs font-medium text-rose-900">
            Left to Be Paid (Due)
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-rose-900">
            {formatCurrency(s.total_remaining_balance)}
          </div>
          <div className="mt-1 text-xs text-rose-700">
            {s.unpaid_orders_count} order(s) with pending balance
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-xs">
          <div className="text-xs font-medium text-amber-900">
            Gold Used &amp; Needed
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-amber-900">
            {s.net_gold_needed_tola > 0
              ? `${formatTola(s.net_gold_needed_tola)} tola needed`
              : s.net_gold_needed_tola < 0
                ? `+${formatTola(Math.abs(s.net_gold_needed_tola))} tola surplus`
                : '0 tola (Met)'}
          </div>
          <div className="mt-1 text-xs text-amber-800">
            Ordered: {formatTola(s.total_gold_ordered_tola)}t · Old Gold: {formatTola(s.total_old_gold_given_tola)}t
          </div>
        </div>
      </section>

      {/* Charts & Pipeline */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="mb-3">
            <h3 className="text-base font-semibold text-stone-900">
              Business Pulse ({days.length <= 1 ? 'By Order' : 'Daily Trend'})
            </h3>
            <p className="text-xs text-stone-500">
              Order value compared against payments received and balance left to collect.
            </p>
          </div>
          <BusinessPulseChart days={days} orders={orders} />
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div>
            <h3 className="text-base font-semibold text-stone-900">
              Order Pipeline &amp; Gold Offset
            </h3>
            <p className="text-xs text-stone-500">
              Where active orders stand right now.
            </p>

            <div className="mt-4 space-y-2.5">
              {statusBreakdown.length === 0 ? (
                <p className="text-sm text-stone-500">No active orders.</p>
              ) : (
                statusBreakdown.map((row) => {
                  const meta = ORDER_STATUS_META[row.status];
                  const pct =
                    s.total_orders > 0
                      ? Math.round((row.count / s.total_orders) * 100)
                      : 0;
                  return (
                    <div key={row.status} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-stone-700">
                          {meta?.label ?? row.status}
                        </span>
                        <span className="tabular-nums text-stone-600">
                          {row.count} ({pct}%) · {formatCurrency(row.total_amount)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100">
                        <div
                          className="h-full rounded-full bg-amber-600"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-stone-200 bg-stone-50 p-3.5">
            <div className="flex items-center justify-between text-xs font-medium text-stone-700">
              <span>Old Gold Offset Coverage</span>
              <span className="tabular-nums text-emerald-700">{goldCoveragePct}%</span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-amber-200">
              <div
                className="h-full rounded-full bg-emerald-600"
                style={{ width: `${goldCoveragePct}%` }}
              />
            </div>
            <div className="mt-1.5 text-[11px] text-stone-500">
              {formatTola(s.total_old_gold_given_tola)} tola ({formatTola(tolaToGrams(s.total_old_gold_given_tola))} g) old gold taken against {formatTola(s.total_gold_ordered_tola)} tola ordered.
            </div>
          </div>
        </div>
      </section>

      {/* Complete Transactions Table */}
      <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
        <div className="border-b border-stone-200 px-5 py-4">
          <h3 className="text-base font-semibold text-stone-900">
            Complete Transactions Ledger
          </h3>
          <p className="text-xs text-stone-500">
            All priced, non-cancelled orders in the selected period. Click any order to manage or print bill.
          </p>
        </div>
        {orders.length === 0 ? (
          <div className="p-8 text-center text-sm text-stone-500">
            No transactions found for this date range.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50/80 text-xs text-stone-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Date &amp; Customer</th>
                  <th className="px-4 py-3 font-medium">Items</th>
                  <th className="px-4 py-3 font-medium">Gold Ordered</th>
                  <th className="px-4 py-3 font-medium">Old Gold</th>
                  <th className="px-4 py-3 font-medium">Order Value</th>
                  <th className="px-4 py-3 font-medium">Paid + Credit</th>
                  <th className="px-4 py-3 font-medium">Left to Pay</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3">
                      <Link
                        href={`/shop/orders/${o.id}`}
                        className="font-medium text-amber-800 hover:underline"
                      >
                        {o.customer_name}
                      </Link>
                      <div className="text-xs text-stone-500">
                        {formatDisplayDate(o.order_date)}
                        {o.customer_phone ? ` · ${o.customer_phone}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-700 max-w-[200px] truncate">
                      {o.items_summary}
                    </td>
                    <td className="px-4 py-3 tabular-nums font-medium text-stone-900">
                      {formatTola(o.total_gold_tola)} t
                    </td>
                    <td className="px-4 py-3 tabular-nums text-emerald-700">
                      {o.old_gold_tola > 0 ? `${formatTola(o.old_gold_tola)} t` : '—'}
                    </td>
                    <td className="px-4 py-3 tabular-nums font-medium text-stone-900">
                      {formatCurrency(o.total_amount)}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-stone-700">
                      {formatCurrency(o.total_settled)}
                    </td>
                    <td className="px-4 py-3 tabular-nums font-medium text-rose-700">
                      {o.remaining_amount > 0 ? formatCurrency(o.remaining_amount) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={o.status} />
                      {o.maker_name && (
                        <div className="mt-1 text-[11px] text-stone-500">
                          Maker: {o.maker_name}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
