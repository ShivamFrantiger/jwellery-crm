'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Printer } from 'lucide-react';
import { toDateInputValue } from '@/lib/date';
import {
  ORDER_STATUSES,
  ORDER_STATUS_META,
  type OrderStatus,
} from '@/lib/order-status';
import {
  calculateOldGoldValue,
  calculateOrderFinalAmounts,
  formatCurrency,
} from '@/lib/pricing';
import type { MakerDTO, OrderDetailDTO } from '@/lib/types';

export function PrintBillButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-stone-800"
    >
      <Printer className="h-4 w-4" />
      Print Bill
    </button>
  );
}

export function OrderManagementPanel({
  order,
  makers,
}: {
  order: OrderDetailDTO;
  makers: MakerDTO[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [makerId, setMakerId] = useState<string>(order.maker_id ?? '');
  const [expectedDate, setExpectedDate] = useState(
    toDateInputValue(order.expected_delivery_date)
  );
  const [actualDate, setActualDate] = useState(
    toDateInputValue(order.actual_delivery_date)
  );
  const [notes, setNotes] = useState(order.notes);
  const [paymentInput, setPaymentInput] = useState('');
  const [oldGoldTola, setOldGoldTola] = useState('');
  const [oldGoldPurity, setOldGoldPurity] = useState('22');
  const [oldGoldDepreciation, setOldGoldDepreciation] = useState('20');
  const [oldGoldRate, setOldGoldRate] = useState(
    String(order.gold_rate_per_tola || '')
  );

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { remaining_due: remainingDue } = calculateOrderFinalAmounts({
    gold_price: order.total_gold_price,
    making_charge: order.total_making_charge,
    advance_amount: order.advance_amount,
    total_old_gold_value: order.total_old_gold_value,
  });

  async function patchOrder(payload: Record<string, unknown>, successText: string) {
    setError(null);
    setMessage(null);
    setSaving(true);

    try {
      const res = await fetch(`/shop/api/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to update order');
        return;
      }
      setMessage(successText);
      if (data.order) {
        setStatus(data.order.status);
        setMakerId(data.order.maker_id ?? '');
        setExpectedDate(toDateInputValue(data.order.expected_delivery_date));
        setActualDate(toDateInputValue(data.order.actual_delivery_date));
      }
      router.refresh();
    } catch {
      setError('Network error while updating order');
    } finally {
      setSaving(false);
    }
  }

  function handleSaveWorkflow(e: React.FormEvent) {
    e.preventDefault();
    patchOrder(
      {
        status,
        maker_id: makerId || null,
        expected_delivery_date: expectedDate || null,
        actual_delivery_date: actualDate || null,
        notes,
      },
      'Maker assignment and order status updated.'
    );
  }

  function handleRecordPayment(amount: number) {
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a valid positive payment amount.');
      return;
    }
    setPaymentInput('');
    patchOrder(
      { add_payment: amount },
      `Recorded cash payment of ${formatCurrency(amount)}.`
    );
  }

  const parsedOldGoldTola = Number(oldGoldTola) || 0;
  const parsedOldGoldPurity = Number(oldGoldPurity) || 0;
  const parsedOldGoldDepreciation = Math.min(
    100,
    Math.max(0, Number(oldGoldDepreciation) || 0)
  );
  const parsedOldGoldRate =
    Number(oldGoldRate) || order.gold_rate_per_tola || 0;
  const liveOldGoldValue =
    parsedOldGoldTola > 0 && parsedOldGoldRate > 0
      ? calculateOldGoldValue({
          gold_tola: parsedOldGoldTola,
          gold_rate_per_tola: parsedOldGoldRate,
          depreciation_percentage: parsedOldGoldDepreciation,
        })
      : 0;

  function handleRecordOldGold() {
    if (!Number.isFinite(parsedOldGoldTola) || parsedOldGoldTola <= 0) {
      setError('Enter a valid positive old gold weight in tola.');
      return;
    }
    if (
      !Number.isFinite(parsedOldGoldPurity) ||
      parsedOldGoldPurity < 1 ||
      parsedOldGoldPurity > 24
    ) {
      setError('Enter a valid purity between 1K and 24K.');
      return;
    }
    if (!Number.isFinite(parsedOldGoldRate) || parsedOldGoldRate <= 0) {
      setError('Enter a valid positive gold rate per tola.');
      return;
    }

    setOldGoldTola('');
    patchOrder(
      {
        add_old_gold: {
          gold_tola: parsedOldGoldTola,
          purity: parsedOldGoldPurity,
          depreciation_percentage: parsedOldGoldDepreciation,
          gold_rate_per_tola: parsedOldGoldRate,
        },
      },
      `Recorded old gold trade-in (${parsedOldGoldTola} tola, ${parsedOldGoldPurity}K) worth ${formatCurrency(liveOldGoldValue)}.`
    );
  }

  return (
    <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs print:hidden">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-stone-900">
            Maker Progress &amp; Payment Settlement
          </h2>
          <p className="text-xs text-stone-500">
            Update when jewelry goes to maker, returns ready, or settles final
            balance.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {order.status !== 'ready' && order.status !== 'delivered' && (
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                patchOrder(
                  { status: 'ready' },
                  'Marked jewelry as returned by maker and ready for pickup.'
                )
              }
              className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
            >
              Mark Ready from Maker
            </button>
          )}
          {order.status !== 'delivered' && order.status !== 'cancelled' && (
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                patchOrder(
                  {
                    status: 'delivered',
                    actual_delivery_date: new Date().toISOString(),
                  },
                  'Marked order as delivered to customer.'
                )
              }
              className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
            >
              Mark Delivered
            </button>
          )}
        </div>
      </div>

      <form
        onSubmit={handleSaveWorkflow}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <label className="block">
          <span className="text-xs font-medium text-stone-700">Assigned Maker</span>
          <select
            value={makerId}
            onChange={(e) => {
              const nextMakerId = e.target.value;
              setMakerId(nextMakerId);
              if (nextMakerId && status === 'pending') {
                setStatus('with_maker');
              }
            }}
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
          >
            <option value="">Unassigned</option>
            {makers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.phone})
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-xs font-medium text-stone-700">Order Status</span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as OrderStatus)}
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
          >
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ORDER_STATUS_META[s].label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-xs font-medium text-stone-700">
            Expected Maker Return Date
          </span>
          <input
            type="date"
            value={expectedDate}
            onChange={(e) => setExpectedDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-stone-700">
            Actual Delivery Date
          </span>
          <input
            type="date"
            value={actualDate}
            onChange={(e) => setActualDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
          />
        </label>

        <label className="block sm:col-span-2">
          <span className="text-xs font-medium text-stone-700">
            Maker / Order Notes
          </span>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
          />
        </label>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Order Status'}
          </button>
        </div>
      </form>

      {remainingDue > 0 && order.status !== 'cancelled' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Option 1: Cash Received */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50 p-4">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-stone-900">
                  Cash Received
                </h3>
                <span className="text-xs text-stone-600">
                  Due:{' '}
                  <strong className="tabular-nums text-amber-900">
                    {formatCurrency(remainingDue)}
                  </strong>
                </span>
              </div>
              <p className="mt-0.5 text-xs text-stone-500">
                Record a cash payment against the remaining balance.
              </p>
            </div>

            <div className="space-y-2.5">
              <label className="block">
                <span className="text-xs font-medium text-stone-700">
                  Cash Amount
                </span>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={paymentInput}
                  onChange={(e) => setPaymentInput(e.target.value)}
                  placeholder="Enter cash received"
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm tabular-nums focus:border-amber-600 focus:outline-none"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={saving || !paymentInput}
                  onClick={() => handleRecordPayment(Number(paymentInput))}
                  className="flex-1 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-amber-800 disabled:opacity-50"
                >
                  Add Cash Payment
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleRecordPayment(remainingDue)}
                  className="rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
                >
                  Settle Full Cash
                </button>
              </div>
            </div>
          </div>

          {/* Option 2: Old Gold Trade-In */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-stone-900">
                  Old Gold Received
                </h3>
                <span className="text-xs font-semibold tabular-nums text-emerald-800">
                  Credit: {formatCurrency(liveOldGoldValue)}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-stone-500">
                Enter old gold details to calculate its value and deduct from
                the bill.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <label className="block">
                <span className="text-xs font-medium text-stone-700">
                  Weight (Tola)
                </span>
                <input
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={oldGoldTola}
                  onChange={(e) => setOldGoldTola(e.target.value)}
                  placeholder="0.000"
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm tabular-nums focus:border-emerald-600 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-stone-700">
                  Purity (K)
                </span>
                <input
                  type="number"
                  min="1"
                  max="24"
                  step="0.5"
                  value={oldGoldPurity}
                  onChange={(e) => setOldGoldPurity(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm tabular-nums focus:border-emerald-600 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-stone-700">
                  Deprec. (%)
                </span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={oldGoldDepreciation}
                  onChange={(e) => setOldGoldDepreciation(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm tabular-nums focus:border-emerald-600 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-stone-700">
                  Rate / Tola
                </span>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={oldGoldRate}
                  onChange={(e) => setOldGoldRate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm tabular-nums focus:border-emerald-600 focus:outline-none"
                />
              </label>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="text-xs text-stone-600">
                Due Balance:{' '}
                <strong className="tabular-nums text-stone-900">
                  {formatCurrency(
                    Math.max(0, remainingDue - liveOldGoldValue)
                  )}
                </strong>
              </div>
              <button
                type="button"
                disabled={saving || liveOldGoldValue <= 0}
                onClick={handleRecordOldGold}
                className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                Add Old Gold Credit
              </button>
            </div>
          </div>
        </div>
      )}

      {message && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {message}
        </p>
      )}
      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </p>
      )}
    </section>
  );
}
