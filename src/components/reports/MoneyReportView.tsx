'use client';

import Link from 'next/link';
import { formatDisplayDate } from '@/lib/date';
import { formatCurrency } from '@/lib/pricing';
import type { FullShopReportResponse } from '@/lib/types';
import { CompositionDonutChart, MoneyCollectionsChart } from './ReportCharts';

export function MoneyReportView({ data }: { data: FullShopReportResponse }) {
  const { summary: s, days, orders } = data;
  const totalVal = s.total_order_value || 0;
  const cashPct = totalVal > 0 ? Math.round((s.total_advance_paid / totalVal) * 100) : 0;
  const oldGoldPct = totalVal > 0 ? Math.round((s.total_old_gold_credit / totalVal) * 100) : 0;
  const duePct = totalVal > 0 ? Math.max(0, 100 - cashPct - oldGoldPct) : 0;

  const pendingDues = [...orders]
    .filter((o) => o.remaining_amount > 0)
    .sort((a, b) => b.remaining_amount - a.remaining_amount);

  return (
    <div className="space-y-6">
      {/* Visual Settlement Progress Bar */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-stone-900">
              Payment Collection Progress
            </h3>
            <p className="text-xs text-stone-500">
              How {formatCurrency(s.total_order_value)} in order value is settled.
            </p>
          </div>
          <div className="text-sm font-bold tabular-nums text-stone-900">
            {s.collection_rate_pct}% Collected
          </div>
        </div>

        <div className="mt-3 flex h-4 w-full overflow-hidden rounded-full bg-stone-100">
          {cashPct > 0 && (
            <div
              className="bg-emerald-600 transition-all"
              style={{ width: `${cashPct}%` }}
              title={`Cash Paid: ${cashPct}%`}
            />
          )}
          {oldGoldPct > 0 && (
            <div
              className="bg-amber-500 transition-all"
              style={{ width: `${oldGoldPct}%` }}
              title={`Old Gold Credit: ${oldGoldPct}%`}
            />
          )}
          {duePct > 0 && (
            <div
              className="bg-rose-500 transition-all"
              style={{ width: `${duePct}%` }}
              title={`Left to Get: ${duePct}%`}
            />
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-4 text-xs text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            Cash Paid: <strong>{formatCurrency(s.total_advance_paid)}</strong> ({cashPct}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            Old Gold Credit: <strong>{formatCurrency(s.total_old_gold_credit)}</strong> ({oldGoldPct}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            Left to Get: <strong>{formatCurrency(s.total_remaining_balance)}</strong> ({duePct}%)
          </span>
        </div>
      </section>

      {/* 4 Money KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-stone-500">Total Order Value</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-stone-900">
            {formatCurrency(s.total_order_value)}
          </div>
          <div className="mt-1 text-xs text-stone-500">
            Gold: {formatCurrency(s.total_gold_price)} · Making: {formatCurrency(s.total_making_charge)}
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-stone-500">Cash / Advance Got</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
            {formatCurrency(s.total_advance_paid)}
          </div>
          <div className="mt-1 text-xs text-stone-500">Direct payments received</div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-stone-500">Old Gold Value Got</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-amber-700">
            {formatCurrency(s.total_old_gold_credit)}
          </div>
          <div className="mt-1 text-xs text-stone-500">Adjusted against bills</div>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-xs">
          <div className="text-xs font-medium text-rose-900">Left to Get (Dues)</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-rose-900">
            {formatCurrency(s.total_remaining_balance)}
          </div>
          <div className="mt-1 text-xs text-rose-700">
            Across {s.unpaid_orders_count} unpaid order(s)
          </div>
        </div>
      </section>

      {/* Money Charts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="mb-3">
            <h3 className="text-base font-semibold text-stone-900">
              Order Value vs Collections ({days.length <= 1 ? 'By Order' : 'Daily'})
            </h3>
            <p className="text-xs text-stone-500">
              Stacked view of cash paid, old gold credit, and remaining due.
            </p>
          </div>
          <MoneyCollectionsChart days={days} orders={orders} />
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="mb-2">
            <h3 className="text-base font-semibold text-stone-900">
              Settlement Breakdown
            </h3>
            <p className="text-xs text-stone-500">
              Cash vs Old Gold vs Pending Dues.
            </p>
          </div>
          <CompositionDonutChart
            emptyMessage="No financial data in this range."
            slices={[
              { name: 'Cash Paid', value: s.total_advance_paid, color: '#059669' },
              { name: 'Old Gold', value: s.total_old_gold_credit, color: '#d97706' },
              { name: 'Left to Get', value: s.total_remaining_balance, color: '#e11d48' },
            ]}
          />
        </div>
      </section>

      {/* Priority Pending Dues Table */}
      <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
        <div className="border-b border-stone-200 px-5 py-4">
          <h3 className="text-base font-semibold text-stone-900">
            Pending Dues Priority List
          </h3>
          <p className="text-xs text-stone-500">
            Orders with remaining balance due, sorted highest due first.
          </p>
        </div>
        {pendingDues.length === 0 ? (
          <div className="p-8 text-center text-sm text-emerald-700">
            All orders in this date range are 100% settled!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50/80 text-xs text-stone-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Order Date</th>
                  <th className="px-4 py-3 font-medium">Order Value</th>
                  <th className="px-4 py-3 font-medium">Paid + Old Gold</th>
                  <th className="px-4 py-3 font-medium">Left to Get</th>
                  <th className="px-4 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {pendingDues.map((o) => (
                  <tr key={o.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3">
                      <div className="font-medium text-stone-900">{o.customer_name}</div>
                      <div className="text-xs text-stone-500">{o.customer_phone || '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-600">
                      {formatDisplayDate(o.order_date)}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-stone-900">
                      {formatCurrency(o.total_amount)}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-emerald-700">
                      {formatCurrency(o.total_settled)}
                    </td>
                    <td className="px-4 py-3 tabular-nums font-bold text-rose-700">
                      {formatCurrency(o.remaining_amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/shop/orders/${o.id}`}
                        className="inline-flex rounded-lg border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
                      >
                        Collect Payment
                      </Link>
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
