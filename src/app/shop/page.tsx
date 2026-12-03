import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { ArrowRight, PlusCircle } from 'lucide-react';
import { MorningRateCard } from '@/components/MorningRateCard';
import { PhoneQuickLookup } from '@/components/PhoneQuickLookup';
import { DatabaseBanner, StatusBadge } from '@/components/StatusBadge';
import { formatDisplayDate } from '@/lib/date';
import {
  calculateOrderFinalAmounts,
  formatCurrency,
  formatTola,
} from '@/lib/pricing';
import {
  getActiveConstants,
  getDailyGoldDemandReport,
  getTodayDateString,
  listOrders,
} from '@/lib/queries';
import { safeQuery } from '@/lib/safe-query';

async function ShopDeskContent() {
  await connection();
  const today = getTodayDateString();

  const res = await safeQuery(async () => {
    const [activeConstant, todayReport, recentOrders, makerQueue] =
      await Promise.all([
        getActiveConstants(),
        getDailyGoldDemandReport({ from: today, to: today }),
        listOrders({ limit: 8 }),
        listOrders({ status: 'with_maker', limit: 6 }),
      ]);
    return { activeConstant, todayReport, recentOrders, makerQueue };
  }, 'Unable to reach MongoDB Atlas.');

  if (!res.ok) {
    return (
      <div className="space-y-6">
        <DatabaseBanner error={res.error} />
        <MorningRateCard
          initialConstant={null}
          todayDate={today}
          dbConfigured={false}
        />
      </div>
    );
  }

  const { activeConstant, todayReport, recentOrders, makerQueue } = res.data;
  const todayRow = todayReport.days[0];
  const requestedToday = todayRow?.requested_gold_tola ?? 0;
  const oldGoldToday = todayRow?.old_gold_received_tola ?? 0;
  const netGoldToday = todayRow?.net_gold_needed_tola ?? 0;

  return (
    <div className="space-y-6">
      <MorningRateCard
        initialConstant={activeConstant}
        todayDate={today}
        dbConfigured={true}
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-stone-500">
            Gold Ordered Today
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-stone-900">
            {formatTola(requestedToday)} tola
          </div>
          <div className="mt-1 text-xs text-stone-500">
            {todayRow?.order_count ?? 0} order(s), {todayRow?.total_pieces ?? 0}{' '}
            piece(s)
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-stone-500">
            Old Gold Received Today
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
            {formatTola(oldGoldToday)} tola
          </div>
          <div className="mt-1 text-xs text-stone-500">
            Credit: {formatCurrency(todayRow?.total_old_gold_credit ?? 0)}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-xs">
          <div className="text-xs font-medium text-amber-900">
            Net Gold Needed Today
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-amber-900">
            {netGoldToday <= 0 ? '0' : formatTola(netGoldToday)} tola
          </div>
          <div className="mt-1 text-xs text-amber-800">
            {netGoldToday <= 0
              ? netGoldToday < 0
                ? `Surplus of ${formatTola(Math.abs(netGoldToday))} tola from old gold`
                : 'Demand fully covered by old gold'
              : 'New raw gold required for today'}
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-stone-500">
            Shop Cumulative Due
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-stone-900">
            {formatCurrency(todayReport.shopSummary.total_remaining_balance)}
          </div>
          <div className="mt-1 text-xs text-stone-500">
            Across {todayReport.shopSummary.total_orders} total order(s)
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-stone-900">
              Recent Customer Orders
            </h3>
            <Link
              href="/shop/orders"
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 hover:underline"
            >
              View all orders
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <p className="mt-4 text-sm text-stone-500">
              No orders yet. Create your first customer order to start tracking
              makers, bills, and daily gold demand.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead>
                  <tr className="border-b border-stone-200 text-xs text-stone-500">
                    <th className="pb-2 font-medium">Customer</th>
                    <th className="pb-2 font-medium">Gold</th>
                    <th className="pb-2 font-medium">Total</th>
                    <th className="pb-2 font-medium">Remaining</th>
                    <th className="pb-2 font-medium">Maker</th>
                    <th className="pb-2 font-medium">Status</th>
                    <th className="pb-2 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {recentOrders.map((order) => {
                    const {
                      grand_total: grandTotal,
                      remaining_due: remainingDue,
                    } = calculateOrderFinalAmounts({
                      gold_price: order.total_gold_price,
                      making_charge: order.total_making_charge,
                      advance_amount: order.advance_amount,
                      total_old_gold_value: order.total_old_gold_value,
                    });
                    return (
                    <tr key={order.id} className="hover:bg-stone-50">
                      <td className="py-2.5 pr-3">
                        <Link
                          href={`/shop/orders/${order.id}`}
                          className="font-medium text-stone-900 hover:text-amber-800"
                        >
                          {order.customer?.name || 'Customer'}
                        </Link>
                        <div className="text-xs text-stone-500">
                          {order.customer?.phone} ·{' '}
                          {formatDisplayDate(order.order_date)}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-stone-700">
                        {formatTola(order.total_gold_tola)} tola
                        <div className="text-xs text-stone-500">
                          {order.total_pieces} pc(s)
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums font-medium text-stone-900">
                        {formatCurrency(grandTotal)}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-stone-700">
                        {formatCurrency(remainingDue)}
                      </td>
                      <td className="py-2.5 pr-3 text-xs">
                        {order.maker ? (
                          <Link
                            href={`/shop/orders?makerId=${order.maker.id}`}
                            className="font-medium text-amber-800 hover:underline"
                          >
                            {order.maker.name}
                          </Link>
                        ) : (
                          <span className="text-stone-400">Unassigned</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge status={order.status} />
                      </td>
                      <td className="py-2.5 text-right">
                        <Link
                          href={`/shop/orders/${order.id}`}
                          className="inline-flex rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-medium text-stone-800 hover:bg-stone-100"
                        >
                          Manage / Bill
                        </Link>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-stone-900">
              In Making Queue
            </h3>
            <Link
              href="/shop/orders?status=with_maker"
              className="text-xs font-medium text-amber-800 hover:underline"
            >
              Manage
            </Link>
          </div>
          {makerQueue.length === 0 ? (
            <p className="mt-4 text-sm text-stone-500">
              No orders currently assigned to makers.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {makerQueue.map((order) => (
                <li
                  key={order.id}
                  className="rounded-xl border border-stone-200 bg-stone-50/70 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/shop/orders/${order.id}`}
                      className="text-sm font-medium text-stone-900 hover:text-amber-800"
                    >
                      {order.customer?.name}
                    </Link>
                    <span className="text-xs font-medium tabular-nums text-stone-700">
                      {formatTola(order.total_gold_tola)} tola
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-stone-500">
                    Maker:{' '}
                    <span className="font-medium text-stone-800">
                      {order.maker ? order.maker.name : 'Unassigned'}
                    </span>{' '}
                    · Expected:{' '}
                    {formatDisplayDate(order.expected_delivery_date)}
                  </div>
                  {order.notes && (
                    <div className="mt-1 line-clamp-1 text-xs text-stone-600">
                      {order.notes}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Jeweler Shop Desk
          </h1>
          <p className="mt-0.5 text-sm text-stone-600">
            Update morning district rates, place custom orders, and monitor
            daily gold demand.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <PhoneQuickLookup />
          <Link
            href="/shop/orders/new"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-amber-800"
          >
            <PlusCircle className="h-4 w-4" />
            New Order
          </Link>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="space-y-4">
            <div className="h-36 animate-pulse rounded-2xl border border-stone-200 bg-white" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div className="h-28 animate-pulse rounded-2xl border border-stone-200 bg-white" />
              <div className="h-28 animate-pulse rounded-2xl border border-stone-200 bg-white" />
              <div className="h-28 animate-pulse rounded-2xl border border-stone-200 bg-white" />
              <div className="h-28 animate-pulse rounded-2xl border border-stone-200 bg-white" />
            </div>
          </div>
        }
      >
        <ShopDeskContent />
      </Suspense>
    </div>
  );
}
