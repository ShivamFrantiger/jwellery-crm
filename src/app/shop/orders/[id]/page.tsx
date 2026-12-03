import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { ArrowLeft, Phone } from 'lucide-react';
import {
  OrderManagementPanel,
  PrintBillButton,
} from '@/components/OrderManagementPanel';
import {
  DownloadBillPdfButton,
  ShareBillWhatsAppButton,
} from '@/components/BillActions';
import { QuoteConfirmPanel } from '@/components/QuoteConfirmPanel';
import { DatabaseBanner, StatusBadge } from '@/components/StatusBadge';
import { SHOP_CONFIG } from '@/lib/config';
import { formatDisplayDate, formatDisplayDateTime } from '@/lib/date';
import {
  calculateOldGoldValue,
  calculateOrderItemPricing,
  formatCurrency,
  formatPurity,
  formatTola,
  roundCurrency,
} from '@/lib/pricing';
import { getActiveConstants, getOrderDetail, listMakers } from '@/lib/queries';
import { safeQuery } from '@/lib/safe-query';

async function OrderDetailContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await paramsPromise;

  const res = await safeQuery(
    () => Promise.all([getOrderDetail(id), getActiveConstants(), listMakers()]),
    'Unable to fetch order.'
  );
  if (!res.ok) {
    return <DatabaseBanner error={res.error} />;
  }

  const [order, activeConstant, makers] = res.data;
  if (!order) {
    notFound();
  }

  const isQuote = order.status === 'quote_requested';
  const billGoldRate = isQuote
    ? (activeConstant?.gold_rate_per_tola ?? 0)
    : order.gold_rate_per_tola;

  const billItems = order.items.map((item) => {
    if (!isQuote) return item;
    const perPiece = activeConstant?.making_charge_per_piece ?? 0;
    const perTola = activeConstant?.making_charge_per_tola ?? 0;
    const pricing = calculateOrderItemPricing({
      quantity: item.quantity,
      gold_tola: item.gold_tola,
      gold_rate_per_tola: billGoldRate,
      making_charge_per_piece: perPiece,
      making_charge_per_tola: perTola,
    });
    return {
      ...item,
      making_charge_per_piece: perPiece,
      making_charge_per_tola: perTola,
      ...pricing,
    };
  });

  const billOldGold = order.old_gold_entries.map((og) => {
    if (!isQuote) return og;
    const depreciation = og.depreciation_percentage ?? 0;
    const total_amount = calculateOldGoldValue({
      gold_tola: og.gold_tola,
      gold_rate_per_tola: billGoldRate,
      depreciation_percentage: depreciation,
    });
    return {
      ...og,
      gold_rate_per_tola: billGoldRate,
      depreciation_percentage: depreciation,
      total_amount,
    };
  });

  const billGoldPrice = isQuote
    ? roundCurrency(billItems.reduce((sum, item) => sum + item.gold_amount, 0))
    : order.total_gold_price;
  const billMakingCharge = isQuote
    ? roundCurrency(
        billItems.reduce((sum, item) => sum + item.total_making_charge, 0)
      )
    : order.total_making_charge;
  const billSubtotal = roundCurrency(billGoldPrice + billMakingCharge);
  const billGoldGst = roundCurrency(billGoldPrice * 0.03);
  const billMakingGst = roundCurrency(billMakingCharge * 0.05);
  const billGst = roundCurrency(billGoldGst + billMakingGst);
  const billGrandTotal = roundCurrency(billSubtotal + billGst);
  const billOldGoldValue = isQuote
    ? roundCurrency(
        billOldGold.reduce((sum, og) => sum + og.total_amount, 0)
      )
    : order.total_old_gold_value;
  const billRemaining = roundCurrency(
    Math.max(0, billGrandTotal - order.advance_amount - billOldGoldValue)
  );

  const billPdfData = {
    orderId: order.id,
    orderDate: order.order_date,
    status: order.status,
    isQuote,
    customerName: order.customer?.name,
    customerPhone: order.customer?.phone,
    items: billItems.map((item) => ({
      item_name: item.item_name,
      quantity: item.quantity,
      weight_tola: item.gold_tola,
      purity_karat: item.purity,
      gold_rate_per_tola: item.gold_rate_per_tola,
      gold_amount: item.gold_amount,
      total_making_charge: item.total_making_charge,
      total_amount: item.total_amount,
    })),
    oldGold: billOldGold.map((og) => ({
      description: 'Old Gold',
      gold_tola: og.gold_tola,
      purity_karat: og.purity,
      depreciation_percentage: og.depreciation_percentage,
      total_amount: og.total_amount,
    })),
    goldPrice: billGoldPrice,
    makingCharge: billMakingCharge,
    subtotal: billSubtotal,
    goldGst: billGoldGst,
    makingGst: billMakingGst,
    grandTotal: billGrandTotal,
    advanceAmount: order.advance_amount,
    oldGoldValue: billOldGoldValue,
    remainingDue: billRemaining,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/shop/orders"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-700 hover:text-stone-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Orders
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {order.customer?.phone && (
            <Link
              href={`/shop/customers?phone=${encodeURIComponent(order.customer.phone)}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-stone-800 hover:bg-stone-50"
            >
              <Phone className="h-4 w-4 text-amber-700" />
              Customer Passbook
            </Link>
          )}
          <DownloadBillPdfButton billData={billPdfData} />
          <ShareBillWhatsAppButton billData={billPdfData} />
          <PrintBillButton />
        </div>
      </div>

      {order.status === 'quote_requested' ? (
        <QuoteConfirmPanel
          order={order}
          activeConstant={activeConstant}
          makers={makers}
        />
      ) : (
        <OrderManagementPanel order={order} makers={makers} />
      )}

      {/* Printable Bill / Invoice */}
      <article
        id="printable-bill"
        className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs sm:p-8 print:rounded-none print:border-0 print:p-0 print:shadow-none"
      >
        <header className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-6 sm:flex-row">
          <div>
            <div className="text-xs font-semibold tracking-widest text-amber-800 uppercase">
              Customer Order Invoice
            </div>
            <h1 className="mt-1 text-2xl font-bold text-stone-900">
              {SHOP_CONFIG.shopName}
            </h1>
            <p className="text-sm text-stone-500">{SHOP_CONFIG.district}</p>
          </div>

          <div className="text-sm sm:text-right">
            <div className="font-mono text-xs text-stone-500">
              BILL #{order.id.slice(-8).toUpperCase()}
            </div>
            <div className="mt-1 font-medium text-stone-900">
              Date: {formatDisplayDateTime(order.order_date)}
            </div>
            <div className="mt-1">
              <StatusBadge status={order.status} />
            </div>
          </div>
        </header>

        <section className="mt-6 grid grid-cols-1 gap-4 rounded-xl border border-stone-200 bg-stone-50/70 p-4 sm:grid-cols-3">
          <div>
            <div className="text-xs font-medium text-stone-500">Customer</div>
            <div className="mt-0.5 font-semibold text-stone-900">
              {order.customer?.name || 'Customer'}
            </div>
            <div className="text-sm text-stone-700">
              {order.customer?.phone || '—'}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-stone-500">
              Snapshotted Gold Rate
            </div>
            <div className="mt-0.5 font-semibold tabular-nums text-stone-900">
              {formatCurrency(order.gold_rate_per_tola)} / tola
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-stone-500">
              Maker Delivery Schedule
            </div>
            <div className="mt-0.5 text-sm text-stone-900">
              Expected: {formatDisplayDate(order.expected_delivery_date)}
            </div>
            {order.actual_delivery_date && (
              <div className="text-xs text-emerald-700">
                Delivered: {formatDisplayDate(order.actual_delivery_date)}
              </div>
            )}
            <div className="mt-1 text-xs text-stone-600 print:hidden">
              Maker:{' '}
              {order.maker ? (
                <Link
                  href={`/shop/orders?makerId=${order.maker.id}`}
                  className="font-medium text-amber-800 hover:underline"
                >
                  {order.maker.name} ({order.maker.phone})
                </Link>
              ) : (
                <span className="text-stone-400">Unassigned</span>
              )}
            </div>
          </div>
        </section>

        {/* Ordered Items Table */}
        <section className="mt-6">
          <h2 className="text-sm font-semibold tracking-wide text-stone-700 uppercase">
            Ordered Jewelry Items
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead className="border-b border-stone-200 text-xs text-stone-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Item</th>
                  <th className="py-2 pr-3 font-medium">Qty</th>
                  <th className="py-2 pr-3 font-medium">Purity</th>
                  <th className="py-2 pr-3 font-medium">Weight (Tola)</th>
                  <th className="py-2 pr-3 font-medium">Gold Value</th>
                  <th className="py-2 pr-3 font-medium">Making Charge</th>
                  <th className="py-2 text-right font-medium">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {billItems.map((item) => (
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
                    <td className="py-2.5 pr-3 tabular-nums text-stone-700">
                      {formatCurrency(item.gold_amount)}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-stone-700">
                      {formatCurrency(item.total_making_charge)}
                      <div className="text-[11px] text-stone-500">
                        ({formatCurrency(item.making_charge_per_piece)}/pc +{' '}
                        {formatCurrency(item.making_charge_per_tola)}/tola)
                      </div>
                    </td>
                    <td className="py-2.5 text-right font-semibold tabular-nums text-stone-900">
                      {formatCurrency(item.total_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Old Gold Table */}
        {order.old_gold_entries.length > 0 && (
          <section className="mt-6">
            <h2 className="text-sm font-semibold tracking-wide text-stone-700 uppercase">
              Old Gold Trade-In Credits
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 text-xs text-stone-500">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Entry</th>
                    <th className="py-2 pr-3 font-medium">Weight (Tola)</th>
                    <th className="py-2 pr-3 font-medium">Purity</th>
                    <th className="py-2 pr-3 font-medium">Rate / Tola</th>
                    <th className="py-2 pr-3 font-medium">Depreciation %</th>
                    <th className="py-2 text-right font-medium">Credit Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {billOldGold.map((og, idx) => (
                    <tr key={og.id}>
                      <td className="py-2.5 pr-3 text-stone-800">
                        Old Gold #{idx + 1}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-stone-800">
                        {formatTola(og.gold_tola)}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-stone-700">
                        {formatPurity(og.purity)}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-stone-700">
                        {formatCurrency(og.gold_rate_per_tola)}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-stone-700">
                        {og.depreciation_percentage}%
                      </td>
                      <td className="py-2.5 text-right font-semibold tabular-nums text-emerald-700">
                        {formatCurrency(og.total_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Bill Totals */}
        <section className="mt-8 flex flex-col justify-between gap-6 border-t border-stone-200 pt-6 sm:flex-row">
          <div className="max-w-md text-xs text-stone-600">
            <div className="font-semibold text-stone-800">
              Notes &amp; Specifications
            </div>
            <p className="mt-1 whitespace-pre-wrap">
              {order.notes || 'No additional instructions.'}
            </p>
            <div className="mt-3 text-stone-500">
              Net Gold Summary: {formatTola(order.total_gold_tola)} tola ordered
              {order.total_old_gold_tola > 0
                ? ` − ${formatTola(order.total_old_gold_tola)} tola old gold = ${formatTola(Math.max(0, order.total_gold_tola - order.total_old_gold_tola))} tola net`
                : ''}
            </div>
          </div>

          <dl className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-stone-600">
                Total Gold ({formatTola(order.total_gold_tola)} tola)
              </dt>
              <dd className="tabular-nums text-stone-900">
                {formatCurrency(billGoldPrice)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-stone-600">
                Total Making ({order.total_pieces} pc)
              </dt>
              <dd className="tabular-nums text-stone-900">
                {formatCurrency(billMakingCharge)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-stone-200 pt-2 text-stone-700">
              <dt>Subtotal</dt>
              <dd className="tabular-nums">{formatCurrency(billSubtotal)}</dd>
            </div>
            <div className="flex justify-between text-stone-600">
              <dt>GST on Gold (3%)</dt>
              <dd className="tabular-nums">{formatCurrency(billGoldGst)}</dd>
            </div>
            <div className="flex justify-between text-stone-600">
              <dt>GST on Making (5%)</dt>
              <dd className="tabular-nums">{formatCurrency(billMakingGst)}</dd>
            </div>
            <div className="flex justify-between border-t border-stone-200 pt-2 font-bold text-stone-900">
              <dt>Grand Total</dt>
              <dd className="tabular-nums">
                {formatCurrency(billGrandTotal)}
              </dd>
            </div>
            <div className="flex justify-between text-stone-600">
              <dt>Less: Paid via Cash</dt>
              <dd className="tabular-nums">
                - {formatCurrency(order.advance_amount)}
              </dd>
            </div>
            <div className="flex justify-between text-emerald-700">
              <dt>Less: Paid via Old Gold</dt>
              <dd className="tabular-nums">
                - {formatCurrency(billOldGoldValue)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-stone-300 pt-2 text-base font-bold text-amber-900">
              <dt>Remaining Balance Due</dt>
              <dd className="tabular-nums">
                {formatCurrency(billRemaining)}
              </dd>
            </div>
          </dl>
        </section>

        <footer className="mt-10 hidden justify-between border-t border-dashed border-stone-300 pt-6 text-xs text-stone-600 print:flex">
          <div>Customer Signature</div>
          <div>Authorized Jeweler Signature</div>
        </footer>
      </article>
    </div>
  );
}

export default function OrderDetailPage(props: PageProps<'/shop/orders/[id]'>) {
  return (
    <Suspense
      fallback={
        <div className="h-96 animate-pulse rounded-2xl border border-stone-200 bg-white" />
      }
    >
      <OrderDetailContent paramsPromise={props.params} />
    </Suspense>
  );
}
