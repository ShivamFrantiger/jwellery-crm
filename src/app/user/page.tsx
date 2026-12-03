import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { BookOpen, PlusCircle } from 'lucide-react';
import { StatusBadge, DatabaseBanner } from '@/components/StatusBadge';
import { formatDisplayDate } from '@/lib/date';
import {
  calculateOrderFinalAmounts,
  formatCurrency,
  formatTola,
} from '@/lib/pricing';
import { getOrdersForCustomer } from '@/lib/queries';
import { safeQuery } from '@/lib/safe-query';
import { getCustomerSession } from '@/lib/session';

async function PortalOrdersContent() {
  await connection();
  const session = await getCustomerSession();
  if (!session) return null;

  const res = await safeQuery(
    () => getOrdersForCustomer(session.customerId),
    'Unable to load your orders.'
  );

  if (!res.ok) {
    return <DatabaseBanner error={res.error} portal="user" />;
  }

  const orders = res.data;

  if (orders.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-10 text-center text-sm text-stone-600">
        You have no orders yet. Place your first custom jewelry request to get
        started.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {orders.map((order) => {
        const isQuote = order.status === 'quote_requested';
        const { remaining_due: remainingDue } = calculateOrderFinalAmounts({
          gold_price: order.total_gold_price,
          making_charge: order.total_making_charge,
          advance_amount: order.advance_amount,
          total_old_gold_value: order.total_old_gold_value,
        });
        return (
          <Link
            key={order.id}
            href={`/user/orders/${order.id}`}
            className="block rounded-2xl border border-stone-200 bg-white p-4 shadow-xs transition-colors hover:border-amber-300 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-xs font-semibold text-stone-500">
                  #{order.id.slice(-8).toUpperCase()}
                </span>
                <span className="text-sm font-semibold text-stone-900">
                  {formatDisplayDate(order.order_date)}
                </span>
                <StatusBadge status={order.status} />
              </div>
              {!isQuote && (
                <span className="text-sm font-semibold tabular-nums text-stone-900">
                  {formatCurrency(remainingDue)}
                </span>
              )}
            </div>
            <div className="mt-2 text-sm text-stone-600">
              {order.items.length} item(s) ·{' '}
              {formatTola(order.total_gold_tola)} tola
              {isQuote ? ' (pricing pending shop review)' : ''} · Expected:{' '}
              {order.expected_delivery_date
                ? formatDisplayDate(order.expected_delivery_date)
                : '-'}
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export default function PortalPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Your Orders
          </h1>
          <p className="mt-0.5 text-sm text-stone-600">
            Track the status and history of every jewelry request you&apos;ve
            placed.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <Link
            href="/user/catalogue"
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900 shadow-xs hover:bg-amber-100"
          >
            <BookOpen className="h-4 w-4" />
            Browse Catalogue
          </Link>
          <Link
            href="/user/orders/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-amber-800"
          >
            <PlusCircle className="h-4 w-4" />
            Custom Order Request
          </Link>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="h-48 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        }
      >
        <PortalOrdersContent />
      </Suspense>
    </div>
  );
}
