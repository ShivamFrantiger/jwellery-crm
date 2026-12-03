import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { ArrowLeft, Receipt } from 'lucide-react';
import { CustomersDirectory } from '@/components/CustomersDirectory';
import { DatabaseBanner, StatusBadge } from '@/components/StatusBadge';
import { formatDisplayDate } from '@/lib/date';
import {
  calculateOrderFinalAmounts,
  formatCurrency,
  formatPurity,
  formatTola,
} from '@/lib/pricing';
import { listCustomersWithStats, lookupCustomerByPhone } from '@/lib/queries';
import { safeQuery } from '@/lib/safe-query';

async function CustomersContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ search?: string; phone?: string }>;
}) {
  await connection();
  const params = await searchParamsPromise;
  const search = params.search?.trim() || undefined;
  const selectedPhone = params.phone?.trim() || undefined;

  if (selectedPhone) {
    return (
      <CustomerTransactionsView
        rawPhone={selectedPhone}
        search={search}
      />
    );
  }

  const res = await safeQuery(
    () => listCustomersWithStats(),
    'Unable to load customers CRM.'
  );

  if (!res.ok) {
    return <DatabaseBanner error={res.error} />;
  }

  return (
    <CustomersDirectory
      customers={res.data}
      initialSearch={search ?? ''}
    />
  );
}

async function CustomerTransactionsView({
  rawPhone,
  search,
}: {
  rawPhone: string;
  search?: string;
}) {
  const backHref = search
    ? `/shop/customers?search=${encodeURIComponent(search)}`
    : '/shop/customers';

  const res = await safeQuery(
    () => lookupCustomerByPhone(rawPhone),
    'Unable to fetch customer transactions.'
  );

  if (!res.ok) {
    return <DatabaseBanner error={res.error} />;
  }

  const result = res.data;
  if (!result) {
    return (
      <div className="space-y-4">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-700 hover:text-stone-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to All Customers
        </Link>
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center">
          <h2 className="text-base font-semibold text-stone-900">
            No transactions found for &ldquo;{rawPhone}&rdquo;
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            Verify the phone number or place a new order to register this
            client.
          </p>
        </div>
      </div>
    );
  }

  const { customer, summary, orders } = result;

  return (
    <div className="space-y-6">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-700 hover:text-stone-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to All Customers
      </Link>

      {/* Customer Header + Cumulative Totals */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col justify-between gap-3 border-b border-stone-200 pb-4 sm:flex-row sm:items-center">
          <div>
            <div className="text-xs font-semibold tracking-wide text-amber-800 uppercase">
              Client Transaction Passbook
            </div>
            <h2 className="mt-0.5 text-xl font-bold text-stone-900">
              {customer.name}
            </h2>
            <div className="text-sm text-stone-600">
              Phone: <span className="font-mono">{customer.phone}</span> ·
              Client since {formatDisplayDate(customer.created_at)}
            </div>
          </div>
          <Link
            href="/shop/orders/new"
            className="self-start rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 hover:bg-amber-100"
          >
            + New Order for Shop
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl bg-stone-50 p-3">
            <div className="text-xs text-stone-500">Orders / Pieces</div>
            <div className="mt-1 text-lg font-bold tabular-nums text-stone-900">
              {summary.total_orders} / {summary.total_pieces} pc
            </div>
          </div>
          <div className="rounded-xl bg-stone-50 p-3">
            <div className="text-xs text-stone-500">Total Gold Bought</div>
            <div className="mt-1 text-lg font-bold tabular-nums text-stone-900">
              {formatTola(summary.total_gold_ordered_tola)} tola
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50/70 p-3">
            <div className="text-xs text-emerald-800">Old Gold Given</div>
            <div className="mt-1 text-lg font-bold tabular-nums text-emerald-800">
              {formatTola(summary.total_old_gold_given_tola)} tola
            </div>
          </div>
          <div className="rounded-xl bg-stone-50 p-3">
            <div className="text-xs text-stone-500">Cumulative Total</div>
            <div className="mt-1 text-lg font-bold tabular-nums text-stone-900">
              {formatCurrency(summary.total_order_value)}
            </div>
          </div>
          <div className="rounded-xl bg-stone-50 p-3">
            <div className="text-xs text-stone-500">Paid + Old Gold</div>
            <div className="mt-1 text-lg font-bold tabular-nums text-stone-900">
              {formatCurrency(
                summary.total_advance_paid + summary.total_old_gold_credit
              )}
            </div>
          </div>
          <div className="rounded-xl bg-amber-50 p-3">
            <div className="text-xs text-amber-900">Cumulative Due</div>
            <div className="mt-1 text-lg font-bold tabular-nums text-amber-900">
              {formatCurrency(summary.total_remaining_balance)}
            </div>
          </div>
        </div>
      </section>

      {/* Individual Transactions */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-stone-900">
          Transaction History ({orders.length})
        </h3>

        {orders.map((order) => {
          const { grand_total: grandTotal, remaining_due: remainingDue } =
            calculateOrderFinalAmounts({
              gold_price: order.total_gold_price,
              making_charge: order.total_making_charge,
              advance_amount: order.advance_amount,
              total_old_gold_value: order.total_old_gold_value,
            });
          return (
          <article
            key={order.id}
            className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-xs font-semibold text-stone-500">
                  #{order.id.slice(-8).toUpperCase()}
                </span>
                <span className="text-sm font-semibold text-stone-900">
                  {formatDisplayDate(order.order_date)}
                </span>
                <StatusBadge status={order.status} />
              </div>

              <Link
                href={`/shop/orders/${order.id}`}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-3 py-1 text-xs font-medium text-stone-800 hover:bg-stone-50"
              >
                <Receipt className="h-3.5 w-3.5" />
                Full Bill
              </Link>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="lg:col-span-2 space-y-3">
                <div>
                  <div className="text-xs font-medium text-stone-500">
                    Jewelry Items Ordered (Rate:{' '}
                    {formatCurrency(order.gold_rate_per_tola)}/tola)
                  </div>
                  <ul className="mt-1.5 divide-y divide-stone-100 text-sm">
                    {order.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between py-1.5"
                      >
                        <span className="text-stone-800">
                          {item.item_name} × {item.quantity} (
                          {formatTola(item.gold_tola)} tola,{' '}
                          {formatPurity(item.purity)})
                        </span>
                        <span className="font-medium tabular-nums text-stone-900">
                          {formatCurrency(item.total_amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {order.old_gold_entries.length > 0 && (
                  <div>
                    <div className="text-xs font-medium text-emerald-800">
                      Old Gold Trade-In
                    </div>
                    <ul className="mt-1 space-y-1 text-xs text-emerald-900">
                      {order.old_gold_entries.map((og) => (
                        <li
                          key={og.id}
                          className="flex items-center justify-between"
                        >
                          <span>
                            {formatTola(og.gold_tola)} tola (
                            {formatPurity(og.purity)}) ·{' '}
                            {og.depreciation_percentage}% depreciation
                          </span>
                          <span className="font-semibold tabular-nums">
                            - {formatCurrency(og.total_amount)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <dl className="space-y-1.5 rounded-xl bg-stone-50 p-3.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-stone-500">Grand Total</dt>
                  <dd className="font-semibold tabular-nums text-stone-900">
                    {formatCurrency(grandTotal)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-stone-500">Advance Paid</dt>
                  <dd className="tabular-nums text-stone-700">
                    {formatCurrency(order.advance_amount)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-stone-500">Old Gold Credit</dt>
                  <dd className="tabular-nums text-emerald-700">
                    {formatCurrency(order.total_old_gold_value)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-stone-200 pt-1.5 font-semibold">
                  <dt className="text-amber-900">Remaining</dt>
                  <dd className="tabular-nums text-amber-900">
                    {formatCurrency(remainingDue)}
                  </dd>
                </div>
                <div className="pt-1 text-stone-500">
                  Maker:{' '}
                  <span className="font-medium text-stone-800">
                    {order.maker ? order.maker.name : 'Unassigned'}
                  </span>
                </div>
                <div className="text-stone-500">
                  Expected Delivery:{' '}
                  {formatDisplayDate(order.expected_delivery_date)}
                </div>
              </dl>
            </div>
          </article>
          );
        })}
      </section>
    </div>
  );
}

export default function CustomersPage(props: PageProps<'/shop/customers'>) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Customers CRM &amp; Passbook
        </h1>
        <p className="mt-0.5 text-sm text-stone-600">
          Search customers by name or phone number, and click any client to
          inspect their full transaction history and balances.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-72 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        }
      >
        <CustomersContent searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
