import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { ArrowLeft } from 'lucide-react';
import { DatabaseBanner, StatusBadge } from '@/components/StatusBadge';
import { DownloadBillPdfButton } from '@/components/BillActions';
import { formatDisplayDate } from '@/lib/date';
import {
  calculateOrderFinalAmounts,
  formatCurrency,
  formatPurity,
  formatTola,
} from '@/lib/pricing';
import { getOrderDetail } from '@/lib/queries';
import { safeQuery } from '@/lib/safe-query';
import { getCustomerSession } from '@/lib/session';

async function PortalOrderDetailContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await paramsPromise;
  const session = await getCustomerSession();
  if (!session) return null;

  const res = await safeQuery(() => getOrderDetail(id), 'Unable to fetch order.');
  if (!res.ok) {
    return <DatabaseBanner error={res.error} portal="user" />;
  }

  const order = res.data;
  if (!order || order.customer_id !== session.customerId) {
    notFound();
  }

  const isQuote = order.status === 'quote_requested';

  return (
    <div className="space-y-6">
      <Link
        href="/user"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-700 hover:text-stone-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Your Orders
      </Link>

      <article className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs sm:p-8">
        <header className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-6 sm:flex-row">
          <div>
            <div className="font-mono text-xs text-stone-500">
              REQUEST #{order.id.slice(-8).toUpperCase()}
            </div>
            <div className="mt-1 text-sm text-stone-700">
              Submitted {formatDisplayDate(order.order_date)}
            </div>
          </div>
          <StatusBadge status={order.status} />
        </header>

        {isQuote && (
          <div className="mt-6 rounded-xl border border-violet-200 bg-violet-50/70 p-4 text-sm text-violet-900">
            Your request is awaiting review by the shop. Pricing (gold rate,
            making charges) will be added once the shop confirms it, and
            you&apos;ll see the full bill here.
          </div>
        )}

        <section className="mt-6">
          <h2 className="text-sm font-semibold tracking-wide text-stone-700 uppercase">
            Requested Items
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="border-b border-stone-200 text-xs text-stone-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Item</th>
                  <th className="py-2 pr-3 font-medium">Qty</th>
                  <th className="py-2 pr-3 font-medium">Purity</th>
                  <th className="py-2 pr-3 font-medium">Weight (Tola)</th>
                  {!isQuote && (
                    <th className="py-2 text-right font-medium">Line Total</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-3 font-medium text-stone-900">
                      {item.item_name}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-stone-700">
                      {item.quantity}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-stone-700">
                      {formatPurity(item.purity)}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-stone-700">
                      {formatTola(item.gold_tola)}
                    </td>
                    {!isQuote && (
                      <td className="py-2.5 text-right font-semibold tabular-nums text-stone-900">
                        {formatCurrency(item.total_amount)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {order.old_gold_entries.length > 0 && (
          <section className="mt-6">
            <h2 className="text-sm font-semibold tracking-wide text-stone-700 uppercase">
              Old Gold Trade-In
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 text-xs text-stone-500">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Weight (Tola)</th>
                    <th className="py-2 pr-3 font-medium">Purity</th>
                    {!isQuote && (
                      <th className="py-2 text-right font-medium">
                        Credit Value
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {order.old_gold_entries.map((og) => (
                    <tr key={og.id}>
                      <td className="py-2.5 pr-3 tabular-nums text-stone-800">
                        {formatTola(og.gold_tola)}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-stone-700">
                        {formatPurity(og.purity)}
                      </td>
                      {!isQuote && (
                        <td className="py-2.5 text-right font-semibold tabular-nums text-emerald-700">
                          {formatCurrency(og.total_amount)}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {order.notes && (
          <section className="mt-6 text-sm text-stone-700">
            <div className="font-semibold text-stone-800">Notes</div>
            <p className="mt-1 whitespace-pre-wrap">{order.notes}</p>
          </section>
        )}

        {!isQuote && (() => {
          const {
            subtotal,
            gold_gst: goldGst,
            making_gst: makingGst,
            grand_total: grandTotal,
            remaining_due: remainingDue,
          } = calculateOrderFinalAmounts({
            gold_price: order.total_gold_price,
            making_charge: order.total_making_charge,
            advance_amount: order.advance_amount,
            total_old_gold_value: order.total_old_gold_value,
          });
          const billPdfData = {
            orderId: order.id,
            orderDate: order.order_date,
            status: order.status,
            isQuote: false,
            customerName: order.customer?.name,
            customerPhone: order.customer?.phone,
            items: order.items.map((item) => ({
              item_name: item.item_name,
              quantity: item.quantity,
              weight_tola: item.gold_tola,
              purity_karat: item.purity,
              gold_rate_per_tola: item.gold_rate_per_tola,
              gold_amount: item.gold_amount,
              total_making_charge: item.total_making_charge,
              total_amount: item.total_amount,
            })),
            oldGold: order.old_gold_entries.map((og) => ({
              description: 'Old Gold',
              gold_tola: og.gold_tola,
              purity_karat: og.purity,
              depreciation_percentage: og.depreciation_percentage,
              total_amount: og.total_amount,
            })),
            goldPrice: order.total_gold_price,
            makingCharge: order.total_making_charge,
            subtotal,
            goldGst,
            makingGst,
            grandTotal,
            advanceAmount: order.advance_amount,
            oldGoldValue: order.total_old_gold_value,
            remainingDue,
          };
          return (
            <section className="mt-8 space-y-4 border-t border-stone-200 pt-6">
              <div className="flex justify-end">
                <DownloadBillPdfButton billData={billPdfData} label="Download Bill (PDF)" />
              </div>
              <div className="flex justify-end">
              <dl className="w-full max-w-xs space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-stone-600">Grand Total</dt>
                  <dd className="tabular-nums font-semibold text-stone-900">
                    {formatCurrency(grandTotal)}
                  </dd>
                </div>
                <div className="flex justify-between text-stone-600">
                  <dt>Paid via Cash</dt>
                  <dd className="tabular-nums">
                    {formatCurrency(order.advance_amount)}
                  </dd>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <dt>Paid via Old Gold</dt>
                  <dd className="tabular-nums">
                    {formatCurrency(order.total_old_gold_value)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-stone-300 pt-2 text-base font-bold text-amber-900">
                  <dt>Remaining Balance Due</dt>
                  <dd className="tabular-nums">
                    {formatCurrency(remainingDue)}
                  </dd>
                </div>
              </dl>
              </div>
            </section>
          );
        })()}
      </article>
    </div>
  );
}

export default function PortalOrderDetailPage(
  props: PageProps<'/user/orders/[id]'>
) {
  return (
    <Suspense
      fallback={
        <div className="h-72 animate-pulse rounded-2xl border border-stone-200 bg-white" />
      }
    >
      <PortalOrderDetailContent paramsPromise={props.params} />
    </Suspense>
  );
}
