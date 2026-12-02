'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toDateInputValue } from '@/lib/date';
import {
  calculateOldGoldValue,
  calculateOrderItemPricing,
  calculateOrderTotals,
  formatCurrency,
  formatTola,
} from '@/lib/pricing';
import type { ConstantDTO, MakerDTO, OrderDetailDTO } from '@/lib/types';

interface QuoteConfirmPanelProps {
  order: OrderDetailDTO;
  activeConstant: ConstantDTO | null;
  makers: MakerDTO[];
}

export function QuoteConfirmPanel({
  order,
  activeConstant,
  makers,
}: QuoteConfirmPanelProps) {
  const router = useRouter();

  const [goldRate, setGoldRate] = useState(
    activeConstant ? String(activeConstant.gold_rate_per_tola) : ''
  );
  const [itemCharges, setItemCharges] = useState(() => {
    const defaultPerPiece = activeConstant
      ? String(activeConstant.making_charge_per_piece)
      : '0';
    const defaultPerTola = activeConstant
      ? String(activeConstant.making_charge_per_tola)
      : '0';
    return Object.fromEntries(
      order.items.map((item) => [
        item.id,
        { perPiece: defaultPerPiece, perTola: defaultPerTola },
      ])
    );
  });
  const [oldGoldDepreciation, setOldGoldDepreciation] = useState(
    Object.fromEntries(order.old_gold_entries.map((og) => [og.id, '20']))
  );
  const [advanceAmount, setAdvanceAmount] = useState('0');
  const [makerId, setMakerId] = useState('');
  const [expectedDate, setExpectedDate] = useState(
    toDateInputValue(order.expected_delivery_date)
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedRate = Math.max(0, Number(goldRate) || 0);

  const preview = useMemo(() => {
    const computedItems = order.items.map((item) => {
      const charges = itemCharges[item.id] ?? { perPiece: '0', perTola: '0' };
      const perPiece = Math.max(0, Number(charges.perPiece) || 0);
      const perTola = Math.max(0, Number(charges.perTola) || 0);
      const pricing = calculateOrderItemPricing({
        quantity: item.quantity,
        gold_tola: item.gold_tola,
        gold_rate_per_tola: parsedRate,
        making_charge_per_piece: perPiece,
        making_charge_per_tola: perTola,
      });
      return { quantity: item.quantity, gold_tola: item.gold_tola, ...pricing };
    });

    const computedOldGold = order.old_gold_entries.map((og) => {
      const depreciation = Math.min(
        100,
        Math.max(0, Number(oldGoldDepreciation[og.id]) || 0)
      );
      const total_amount = calculateOldGoldValue({
        gold_tola: og.gold_tola,
        gold_rate_per_tola: parsedRate,
        depreciation_percentage: depreciation,
      });
      return { gold_tola: og.gold_tola, total_amount };
    });

    const advance = Math.max(0, Number(advanceAmount) || 0);
    const summary = calculateOrderTotals({
      items: computedItems,
      oldGoldEntries: computedOldGold,
      advance_amount: advance,
    });

    return { computedItems, summary };
  }, [order, itemCharges, oldGoldDepreciation, advanceAmount, parsedRate]);

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const payload = {
        gold_rate_per_tola: Number(goldRate),
        items: order.items.map((item) => ({
          id: item.id,
          making_charge_per_piece: Number(itemCharges[item.id]?.perPiece ?? 0),
          making_charge_per_tola: Number(itemCharges[item.id]?.perTola ?? 0),
        })),
        old_gold_entries: order.old_gold_entries.map((og) => ({
          id: og.id,
          depreciation_percentage: Number(oldGoldDepreciation[og.id] ?? 0),
        })),
        advance_amount: Number(advanceAmount) || 0,
        maker_id: makerId || null,
        expected_delivery_date: expectedDate || null,
      };

      const res = await fetch(`/shop/api/orders/${order.id}/confirm`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not confirm this order');
        return;
      }
      router.refresh();
    } catch {
      setError('Network error while confirming order');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-violet-200 bg-violet-50/40 p-5 shadow-xs print:hidden">
      <div>
        <h2 className="text-base font-semibold text-stone-900">
          Review &amp; Confirm Customer Request
        </h2>
        <p className="text-xs text-stone-600">
          This order was submitted by the customer and has no pricing yet. Set
          today&apos;s gold rate and making charges to confirm it.
        </p>
      </div>

      <form onSubmit={handleConfirm} className="space-y-4">
        <label className="block max-w-xs">
          <span className="text-xs font-medium text-stone-700">
            Gold Rate per Tola *
          </span>
          <input
            type="number"
            step="0.01"
            min="0.01"
            required
            value={goldRate}
            onChange={(e) => setGoldRate(e.target.value)}
            placeholder="e.g. 160000"
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm tabular-nums focus:border-amber-600 focus:outline-none"
          />
        </label>

        <div className="space-y-3">
          {order.items.map((item, idx) => {
            const calc = preview.computedItems[idx];
            const charges = itemCharges[item.id] ?? { perPiece: '0', perTola: '0' };
            return (
              <div
                key={item.id}
                className="rounded-xl border border-stone-200 bg-white p-3.5"
              >
                <div className="text-sm font-medium text-stone-900">
                  {item.item_name} × {item.quantity} ({formatTola(item.gold_tola)}{' '}
                  tola, {item.purity}K)
                </div>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-stone-700">
                      Making / Piece
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={charges.perPiece}
                      onChange={(e) =>
                        setItemCharges((prev) => ({
                          ...prev,
                          [item.id]: { ...charges, perPiece: e.target.value },
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-stone-700">
                      Making / Tola
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={charges.perTola}
                      onChange={(e) =>
                        setItemCharges((prev) => ({
                          ...prev,
                          [item.id]: { ...charges, perTola: e.target.value },
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm tabular-nums"
                    />
                  </label>
                </div>
                <div className="mt-2 text-xs text-stone-600">
                  Line Total:{' '}
                  <strong className="tabular-nums text-stone-900">
                    {formatCurrency(calc?.total_amount ?? 0)}
                  </strong>
                </div>
              </div>
            );
          })}
        </div>

        {order.old_gold_entries.length > 0 && (
          <div className="space-y-3">
            {order.old_gold_entries.map((og) => (
              <div
                key={og.id}
                className="rounded-xl border border-emerald-200 bg-white p-3.5"
              >
                <div className="text-sm font-medium text-stone-900">
                  Old gold: {formatTola(og.gold_tola)} tola ({og.purity}K)
                </div>
                <label className="mt-2 block max-w-xs">
                  <span className="text-xs font-medium text-stone-700">
                    Depreciation %
                  </span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={oldGoldDepreciation[og.id] ?? '20'}
                    onChange={(e) =>
                      setOldGoldDepreciation((prev) => ({
                        ...prev,
                        [og.id]: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm tabular-nums"
                  />
                </label>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="block">
            <span className="text-xs font-medium text-stone-700">
              Advance Received
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={advanceAmount}
              onChange={(e) => setAdvanceAmount(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm tabular-nums focus:border-amber-600 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-stone-700">
              Assign Maker (Optional)
            </span>
            <select
              value={makerId}
              onChange={(e) => setMakerId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
            >
              <option value="">Assign later</option>
              {makers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.phone})
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-stone-700">
              Maker Expected Completion Date
            </span>
            <input
              type="date"
              value={expectedDate}
              onChange={(e) => setExpectedDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
            />
          </label>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-sm">
          <span className="text-amber-900">Grand Total</span>
          <span className="font-bold tabular-nums text-amber-900">
            {formatCurrency(preview.summary.total_amount)}
          </span>
        </div>

        {error && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-amber-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? 'Confirming...' : 'Confirm Order & Generate Bill'}
        </button>
      </form>
    </section>
  );
}
