import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { PlusCircle } from 'lucide-react';
import { DatabaseBanner, StatusBadge } from '@/components/StatusBadge';
import { formatDisplayDate } from '@/lib/date';
import {
  ORDER_STATUSES,
  ORDER_STATUS_META,
  type OrderStatus,
} from '@/lib/order-status';
import {
  calculateOrderFinalAmounts,
  formatCurrency,
  formatTola,
} from '@/lib/pricing';
import { getTodayDateString, listOrders } from '@/lib/queries';
import { safeQuery } from '@/lib/safe-query';

async function OrdersListContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{
    status?: string;
    phone?: string;
    date?: string;
    makerId?: string;
  }>;
}) {
  await connection();
  const params = await searchParamsPromise;
  const activeStatus =
    params.status && ORDER_STATUSES.includes(params.status as OrderStatus)
      ? (params.status as OrderStatus)
      : undefined;
  const phone = params.phone?.trim() || undefined;
  const date = params.date?.trim() || undefined;
  const makerId = params.makerId?.trim() || undefined;
  const today = getTodayDateString();

  const res = await safeQuery(
    () =>
      listOrders({
        status: activeStatus,
        phone,
        date,
        makerId,
        limit: 100,
      }),
    'Unable to load orders.'
  );

  if (!res.ok) {
    return <DatabaseBanner error={res.error} />;
  }

  const orders = res.data;

  return (
    <div className="space-y-5">
      {/* Filter bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap gap-1.5">
          <Link
            href="/shop/orders"
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              !activeStatus
                ? 'bg-stone-900 text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            All Orders
          </Link>
          {ORDER_STATUSES.map((status) => (
            <Link
              key={status}
              href={`/shop/orders?status=${status}`}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                activeStatus === status
                  ? 'bg-amber-700 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              {ORDER_STATUS_META[status].label}
            </Link>
          ))}
        </div>

        <form
          action="/shop/orders"
          method="get"
          className="flex flex-wrap items-center gap-2"
        >
          {activeStatus && (
            <input type="hidden" name="status" value={activeStatus} />
          )}
          <input
            type="tel"
            name="phone"
            defaultValue={phone ?? ''}
            placeholder="Filter by customer phone..."
            className="w-56 rounded-lg border border-stone-300 px-3 py-1.5 text-sm focus:border-amber-600 focus:outline-none"
          />
          <input
            type="date"
            name="date"
            defaultValue={date ?? ''}
            className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm focus:border-amber-600 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-stone-900 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-stone-800"
          >
            Apply
          </button>
          {(phone || date || activeStatus) && (
            <Link
              href="/shop/orders"
              className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50"
            >
              Reset
            </Link>
          )}
        </form>
      </div>

      {/* Orders Table */}
      <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
        {orders.length === 0 ? (
          <div className="p-8 text-center text-sm text-stone-500">
            No orders match these filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50/80 text-xs text-stone-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Order / Date</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">New / Old Gold</th>
                  <th className="px-4 py-3 font-medium">Grand Total</th>
                  <th className="px-4 py-3 font-medium">Remaining</th>
                  <th className="px-4 py-3 font-medium">Assigned Maker</th>
                  <th className="px-4 py-3 font-medium">Maker Expected</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {orders.map((order) => {
                  const {
                    grand_total: grandTotal,
                    remaining_due: remainingDue,
                  } = calculateOrderFinalAmounts({
                    gold_price: order.total_gold_price,
                    making_charge: order.total_making_charge,
                    advance_amount: order.advance_amount,
                    total_old_gold_value: order.total_old_gold_value,
                  });
                  const isOverdue =
                    order.expected_delivery_date &&
                    (order.status === 'pending' ||
                      order.status === 'with_maker') &&
                    order.expected_delivery_date.slice(0, 10) < today;

                  return (
                    <tr key={order.id} className="hover:bg-stone-50/70">
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs text-stone-500">
                          #{order.id.slice(-6).toUpperCase()}
                        </div>
                        <div className="text-xs text-stone-700">
                          {formatDisplayDate(order.order_date)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-stone-900">
                          {order.customer?.name || 'Customer'}
                        </div>
                        {order.customer?.phone && (
                          <Link
                            href={`/shop/customers?phone=${encodeURIComponent(order.customer.phone)}`}
                            className="text-xs text-amber-800 hover:underline"
                          >
                            {order.customer.phone}
                          </Link>
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        <div className="text-stone-900">
                          {formatTola(order.total_gold_tola)} tola (
                          {order.total_pieces} pc)
                        </div>
                        {order.total_old_gold_tola > 0 && (
                          <div className="text-xs text-emerald-700">
                            Old: {formatTola(order.total_old_gold_tola)} tola
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums font-medium text-stone-900">
                        {formatCurrency(grandTotal)}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        <span
                          className={
                            remainingDue > 0
                              ? 'font-semibold text-amber-900'
                              : 'text-emerald-700'
                          }
                        >
                          {formatCurrency(remainingDue)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {order.maker ? (
                          <div>
                            <Link
                              href={`/shop/orders?makerId=${order.maker.id}`}
                              className="font-medium text-amber-800 hover:underline"
                            >
                              {order.maker.name}
                            </Link>
                            <div className="font-mono text-[11px] text-stone-500">
                              {order.maker.phone}
                            </div>
                          </div>
                        ) : (
                          <span className="text-stone-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={
                            isOverdue
                              ? 'font-semibold text-rose-700'
                              : 'text-stone-700'
                          }
                        >
                          {formatDisplayDate(order.expected_delivery_date)}
                          {isOverdue ? ' (Overdue)' : ''}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={order.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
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
    </div>
  );
}

export default function OrdersPage(props: PageProps<'/shop/orders'>) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Orders &amp; Maker Processing Queue
          </h1>
          <p className="mt-0.5 text-sm text-stone-600">
            Track jewelry crafting timelines with makers, mark completed pieces,
            and manage customer balances.
          </p>
        </div>
        <Link
          href="/shop/orders/new"
          className="inline-flex items-center gap-1.5 self-start rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-amber-800"
        >
          <PlusCircle className="h-4 w-4" />
          New Order
        </Link>
      </div>

      <Suspense
        fallback={
          <div className="h-72 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        }
      >
        <OrdersListContent searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
