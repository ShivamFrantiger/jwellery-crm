'use client';

import Link from 'next/link';
import { formatDisplayDate } from '@/lib/date';
import { formatTola, tolaToGrams } from '@/lib/pricing';
import type { FullShopReportResponse } from '@/lib/types';
import { GoldComparisonChart, PurityBreakdownChart } from './ReportCharts';

export function GoldReportView({ data }: { data: FullShopReportResponse }) {
  const { summary: s, days, orders, purityBreakdown } = data;
  const deficit = s.net_gold_needed_tola;

  return (
    <div className="space-y-6">
      {/* Hero Action Banner */}
      <section
        className={`rounded-2xl border p-5 shadow-xs ${
          deficit > 0
            ? 'border-amber-300 bg-amber-50/90 text-amber-950'
            : 'border-emerald-300 bg-emerald-50/90 text-emerald-950'
        }`}
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider opacity-80">
              Net Gold Procurement Action
            </div>
            <div className="mt-1 text-2xl font-bold tabular-nums sm:text-3xl">
              {deficit > 0
                ? `Order ${formatTola(deficit)} tola (${formatTola(tolaToGrams(deficit))} g) of gold`
                : deficit < 0
                  ? `Surplus of +${formatTola(Math.abs(deficit))} tola (${formatTola(tolaToGrams(Math.abs(deficit)))} g)`
                  : '0 tola needed — Demand 100% covered by old gold'}
            </div>
          </div>
          <div className="text-sm opacity-90 sm:text-right">
            <div>Ordered: {formatTola(s.total_gold_ordered_tola)} tola</div>
            <div>Old Gold: {formatTola(s.total_old_gold_given_tola)} tola</div>
          </div>
        </div>
      </section>

      {/* 3 Gold KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-stone-500">
            Gold Ordered (New Jewelry)
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-stone-900">
            {formatTola(s.total_gold_ordered_tola)} tola
          </div>
          <div className="mt-1 text-xs text-stone-500">
            {formatTola(tolaToGrams(s.total_gold_ordered_tola))} grams · {s.total_pieces} piece(s)
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-stone-500">
            Old Gold Taken (Trade-Ins)
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
            {formatTola(s.total_old_gold_given_tola)} tola
          </div>
          <div className="mt-1 text-xs text-stone-500">
            {formatTola(tolaToGrams(s.total_old_gold_given_tola))} grams · {s.old_gold_entries_count} entries (avg {s.avg_old_gold_depreciation_pct}% dep.)
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-xs">
          <div className="text-xs font-medium text-amber-900">
            Required Gold to Order
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-amber-900">
            {deficit > 0 ? `${formatTola(deficit)} tola` : '0 tola'}
          </div>
          <div className="mt-1 text-xs text-amber-800">
            {deficit > 0
              ? `${formatTola(tolaToGrams(deficit))} grams raw gold needed`
              : 'No additional gold purchase needed'}
          </div>
        </div>
      </section>

      {/* Gold Charts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="mb-3">
            <h3 className="text-base font-semibold text-stone-900">
              Gold Ordered vs Old Gold Taken ({days.length <= 1 ? 'By Order' : 'Daily'})
            </h3>
            <p className="text-xs text-stone-500">
              Visual gap between customer gold demand and old gold trade-ins.
            </p>
          </div>
          <GoldComparisonChart days={days} orders={orders} />
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="mb-3">
            <h3 className="text-base font-semibold text-stone-900">
              By Gold Purity (Karat)
            </h3>
            <p className="text-xs text-stone-500">
              Ordered vs old gold split by purity.
            </p>
          </div>
          <PurityBreakdownChart purityBreakdown={purityBreakdown} />
        </div>
      </section>

      {/* Metal Breakdown Table */}
      <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
        <div className="border-b border-stone-200 px-5 py-4">
          <h3 className="text-base font-semibold text-stone-900">
            Order-by-Order Metal Breakdown
          </h3>
          <p className="text-xs text-stone-500">
            Exact gold weight ordered, old gold received, and net gold required per order.
          </p>
        </div>
        {orders.length === 0 ? (
          <div className="p-8 text-center text-sm text-stone-500">
            No gold orders found for this date range.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50/80 text-xs text-stone-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Date &amp; Customer</th>
                  <th className="px-4 py-3 font-medium">Items &amp; Purity</th>
                  <th className="px-4 py-3 font-medium">Ordered (tola / g)</th>
                  <th className="px-4 py-3 font-medium">Old Gold (tola / g)</th>
                  <th className="px-4 py-3 font-medium">Net Gold Needed</th>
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
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-700">
                      <div className="font-medium text-stone-900">{o.items_summary}</div>
                      <div className="text-stone-500">Purity: {o.purities_summary}</div>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <div className="font-medium text-stone-900">
                        {formatTola(o.total_gold_tola)} tola
                      </div>
                      <div className="text-xs text-stone-500">
                        {formatTola(tolaToGrams(o.total_gold_tola))} g
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-emerald-700">
                      {o.old_gold_tola > 0 ? (
                        <>
                          <div className="font-medium">{formatTola(o.old_gold_tola)} tola</div>
                          <div className="text-xs text-emerald-600">
                            {formatTola(tolaToGrams(o.old_gold_tola))} g
                          </div>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {o.net_gold_tola > 0 ? (
                        <span className="inline-flex rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                          {formatTola(o.net_gold_tola)} tola needed
                        </span>
                      ) : o.net_gold_tola === 0 ? (
                        <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          0 (Met)
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          +{formatTola(Math.abs(o.net_gold_tola))} tola surplus
                        </span>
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
