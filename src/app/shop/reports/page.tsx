import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { DatabaseBanner } from '@/components/StatusBadge';
import { formatDisplayDate } from '@/lib/date';
import { formatCurrency, formatTola } from '@/lib/pricing';
import { getDailyGoldDemandReport } from '@/lib/queries';
import { safeQuery } from '@/lib/safe-query';

async function ReportsContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ from?: string; to?: string }>;
}) {
  await connection();
  const params = await searchParamsPromise;
  const from = params.from?.trim() || undefined;
  const to = params.to?.trim() || undefined;

  const res = await safeQuery(
    () => getDailyGoldDemandReport({ from, to }),
    'Unable to generate report.'
  );

  if (!res.ok) {
    return <DatabaseBanner error={res.error} />;
  }

  const { days, shopSummary } = res.data;

  return (
    <div className="space-y-6">
      {/* Shop-Wide Cumulative Totals */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-stone-500">
            Cumulative Shop Revenue
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-stone-900">
            {formatCurrency(shopSummary.total_order_value)}
          </div>
          <div className="mt-1 text-xs text-stone-500">
            {shopSummary.total_orders} order(s) · {shopSummary.total_pieces}{' '}
            piece(s)
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-stone-500">
            Cumulative Gold Ordered
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-stone-900">
            {formatTola(shopSummary.total_gold_ordered_tola)} tola
          </div>
          <div className="mt-1 text-xs text-stone-500">
            Making charges: {formatCurrency(shopSummary.total_making_charge)}
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-stone-500">
            Cumulative Old Gold Received
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
            {formatTola(shopSummary.total_old_gold_given_tola)} tola
          </div>
          <div className="mt-1 text-xs text-stone-500">
            Credit: {formatCurrency(shopSummary.total_old_gold_credit)}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-xs">
          <div className="text-xs font-medium text-amber-900">
            Cumulative Pending Balance
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-amber-900">
            {formatCurrency(shopSummary.total_remaining_balance)}
          </div>
          <div className="mt-1 text-xs text-amber-800">
            Advances paid: {formatCurrency(shopSummary.total_advance_paid)}
          </div>
        </div>
      </section>

      {/* Date Filter */}
      <form
        action="/shop/reports"
        method="get"
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs"
      >
        <label className="block">
          <span className="text-xs font-medium text-stone-700">From Date</span>
          <input
            type="date"
            name="from"
            defaultValue={from ?? ''}
            className="mt-1 block rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
          />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-stone-700">To Date</span>
          <input
            type="date"
            name="to"
            defaultValue={to ?? ''}
            className="mt-1 block rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
          />
        </label>
        <button
          type="submit"
          className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800"
        >
          Filter Dates
        </button>
        {(from || to) && (
          <Link
            href="/shop/reports"
            className="rounded-lg border border-stone-300 px-3.5 py-2 text-sm text-stone-700 hover:bg-stone-50"
          >
            Show All Dates
          </Link>
        )}
      </form>

      {/* Daily Gold Demand Table */}
      <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
        <div className="border-b border-stone-200 px-5 py-4">
          <h2 className="text-base font-semibold text-stone-900">
            Daily Gold Demand Breakdown
          </h2>
          <p className="text-xs text-stone-500">
            Net Gold Needed = Ordered Gold (tola) − Old Gold Given Against
            Orders (tola). Click any date to inspect its orders.
          </p>
        </div>

        {days.length === 0 ? (
          <div className="p-8 text-center text-sm text-stone-500">
            No non-cancelled orders found for the selected date range.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50/80 text-xs text-stone-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Orders / Pcs</th>
                  <th className="px-4 py-3 font-medium">Requested Gold</th>
                  <th className="px-4 py-3 font-medium">Old Gold Given</th>
                  <th className="px-4 py-3 font-medium">Net Gold Needed</th>
                  <th className="px-4 py-3 font-medium">Total Sales</th>
                  <th className="px-4 py-3 font-medium">Advance + Old Gold</th>
                  <th className="px-4 py-3 font-medium">Remaining Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {days.map((day) => {
                  const deficit = day.net_gold_needed_tola;
                  return (
                    <tr key={day.date} className="hover:bg-stone-50/70">
                      <td className="px-4 py-3 font-medium">
                        <Link
                          href={`/shop/orders?date=${day.date}`}
                          className="text-amber-800 hover:underline"
                        >
                          {formatDisplayDate(`${day.date}T12:00:00Z`)}
                        </Link>
                        <div className="font-mono text-[11px] text-stone-400">
                          {day.date}
                        </div>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-stone-700">
                        {day.order_count} / {day.total_pieces} pc
                      </td>
                      <td className="px-4 py-3 tabular-nums font-medium text-stone-900">
                        {formatTola(day.requested_gold_tola)} tola
                      </td>
                      <td className="px-4 py-3 tabular-nums text-emerald-700">
                        {formatTola(day.old_gold_received_tola)} tola
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {deficit > 0 ? (
                          <span className="inline-flex rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                            {formatTola(deficit)} tola needed
                          </span>
                        ) : deficit === 0 ? (
                          <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            0 tola (Met)
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            +{formatTola(Math.abs(deficit))} tola surplus
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums font-medium text-stone-900">
                        {formatCurrency(day.total_order_value)}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-stone-600">
                        {formatCurrency(
                          day.total_advance_paid + day.total_old_gold_credit
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums font-medium text-amber-900">
                        {formatCurrency(day.total_remaining_balance)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function ReportsPage(props: PageProps<'/shop/reports'>) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Daily Gold Demand &amp; Shop Ledger
        </h1>
        <p className="mt-0.5 text-sm text-stone-600">
          Track how much gold is ordered daily, how much old gold offsets it,
          net gold to procure, and cumulative shop financials.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-96 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        }
      >
        <ReportsContent searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
