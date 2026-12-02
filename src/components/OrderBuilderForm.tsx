'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Plus, Scale, Trash2, UserCheck } from 'lucide-react';
import { toDateInputValue } from '@/lib/date';
import {
  TOLA_TO_GRAMS,
  calculateOldGoldValue,
  calculateOrderItemPricing,
  calculateOrderTotals,
  formatCurrency,
  formatTola,
  gramsToTola,
  normalizePhone,
} from '@/lib/pricing';
import type { ConstantDTO, MakerDTO } from '@/lib/types';

interface ItemDraft {
  key: string;
  item_name: string;
  quantity: string;
  gold_tola: string;
  purity: string;
  override_making: boolean;
  making_charge_per_piece: string;
  making_charge_per_tola: string;
}

interface OldGoldDraft {
  key: string;
  gold_tola: string;
  purity: string;
  depreciation_percentage: string;
}

interface OrderBuilderFormProps {
  activeConstant: ConstantDTO | null;
  makers: MakerDTO[];
  dbConfigured: boolean;
}

function makeKey(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function OrderBuilderForm({
  activeConstant,
  makers,
  dbConfigured,
}: OrderBuilderFormProps) {
  const router = useRouter();

  const [customerPhone, setCustomerPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [lookupHint, setLookupHint] = useState<string | null>(null);

  const [goldRate, setGoldRate] = useState(
    activeConstant ? String(activeConstant.gold_rate_per_tola) : ''
  );
  const [defaultPerPiece, setDefaultPerPiece] = useState(
    activeConstant ? String(activeConstant.making_charge_per_piece) : '0'
  );
  const [defaultPerTola, setDefaultPerTola] = useState(
    activeConstant ? String(activeConstant.making_charge_per_tola) : '0'
  );

  const [items, setItems] = useState<ItemDraft[]>([
    {
      key: 'item-1',
      item_name: '',
      quantity: '1',
      gold_tola: '0.5',
      purity: '22',
      override_making: false,
      making_charge_per_piece: activeConstant
        ? String(activeConstant.making_charge_per_piece)
        : '0',
      making_charge_per_tola: activeConstant
        ? String(activeConstant.making_charge_per_tola)
        : '0',
    },
  ]);

  const [oldGoldEntries, setOldGoldEntries] = useState<OldGoldDraft[]>([]);
  const [advanceAmount, setAdvanceAmount] = useState('0');
  const [makerId, setMakerId] = useState('');
  const [expectedDate, setExpectedDate] = useState('');
  const [notes, setNotes] = useState('');

  // Optional gram-to-tola helper state
  const [gramsHelper, setGramsHelper] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function lookupCustomer(phoneValue: string) {
    const cleaned = normalizePhone(phoneValue);
    if (cleaned.replace(/^\+/, '').length < 6) {
      setLookupHint(null);
      return;
    }
    try {
      const res = await fetch(
        `/shop/api/customers?phone=${encodeURIComponent(cleaned)}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data.customer?.name) {
          setCustomerName((prev) => prev.trim() || data.customer.name);
          setLookupHint(
            `Returning client: ${data.customer.name} (${data.summary?.total_orders ?? 0} past orders)`
          );
          return;
        }
      }
      setLookupHint('New client — will be registered automatically');
    } catch {
      setLookupHint(null);
    }
  }

  function addItemRow() {
    setItems((prev) => [
      ...prev,
      {
        key: makeKey('item'),
        item_name: '',
        quantity: '1',
        gold_tola: '',
        purity: '22',
        override_making: false,
        making_charge_per_piece: defaultPerPiece || '0',
        making_charge_per_tola: defaultPerTola || '0',
      },
    ]);
  }

  function removeItemRow(key: string) {
    setItems((prev) => (prev.length > 1 ? prev.filter((i) => i.key !== key) : prev));
  }

  function updateItem(key: string, patch: Partial<ItemDraft>) {
    setItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, ...patch } : item))
    );
  }

  function addOldGoldRow() {
    setOldGoldEntries((prev) => [
      ...prev,
      {
        key: makeKey('og'),
        gold_tola: '',
        purity: '22',
        depreciation_percentage: '20',
      },
    ]);
  }

  function removeOldGoldRow(key: string) {
    setOldGoldEntries((prev) => prev.filter((og) => og.key !== key));
  }

  function updateOldGold(key: string, patch: Partial<OldGoldDraft>) {
    setOldGoldEntries((prev) =>
      prev.map((og) => (og.key === key ? { ...og, ...patch } : og))
    );
  }

  function setTurnaroundDays(days: number) {
    const target = new Date();
    target.setDate(target.getDate() + days);
    setExpectedDate(toDateInputValue(target.toISOString()));
  }

  const parsedRate = Math.max(0, Number(goldRate) || 0);
  const parsedDefaultPiece = Math.max(0, Number(defaultPerPiece) || 0);
  const parsedDefaultTola = Math.max(0, Number(defaultPerTola) || 0);

  const preview = useMemo(() => {
    const computedItems = items.map((item) => {
      const quantity = Math.max(0, Math.floor(Number(item.quantity) || 0));
      const gold_tola = Math.max(0, Number(item.gold_tola) || 0);
      const perPiece = item.override_making
        ? Math.max(0, Number(item.making_charge_per_piece) || 0)
        : parsedDefaultPiece;
      const perTola = item.override_making
        ? Math.max(0, Number(item.making_charge_per_tola) || 0)
        : parsedDefaultTola;

      const pricing = calculateOrderItemPricing({
        quantity,
        gold_tola,
        gold_rate_per_tola: parsedRate,
        making_charge_per_piece: perPiece,
        making_charge_per_tola: perTola,
      });

      return {
        key: item.key,
        quantity,
        gold_tola,
        ...pricing,
      };
    });

    const computedOldGold = oldGoldEntries.map((entry) => {
      const gold_tola = Math.max(0, Number(entry.gold_tola) || 0);
      const depreciation_percentage = Math.min(
        100,
        Math.max(0, Number(entry.depreciation_percentage) || 0)
      );
      const total_amount = calculateOldGoldValue({
        gold_tola,
        gold_rate_per_tola: parsedRate,
        depreciation_percentage,
      });
      return {
        key: entry.key,
        gold_tola,
        total_amount,
      };
    });

    const advance = Math.max(0, Number(advanceAmount) || 0);
    const summary = calculateOrderTotals({
      items: computedItems,
      oldGoldEntries: computedOldGold,
      advance_amount: advance,
    });

    return { computedItems, computedOldGold, summary };
  }, [
    items,
    oldGoldEntries,
    advanceAmount,
    parsedRate,
    parsedDefaultPiece,
    parsedDefaultTola,
  ]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const payload = {
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        gold_rate_per_tola: Number(goldRate),
        items: items.map((item) => ({
          item_name: item.item_name.trim(),
          quantity: Number(item.quantity),
          gold_tola: Number(item.gold_tola),
          purity: Number(item.purity),
          making_charge_per_piece: item.override_making
            ? Number(item.making_charge_per_piece)
            : parsedDefaultPiece,
          making_charge_per_tola: item.override_making
            ? Number(item.making_charge_per_tola)
            : parsedDefaultTola,
        })),
        old_gold_entries: oldGoldEntries.map((og) => ({
          gold_tola: Number(og.gold_tola),
          purity: Number(og.purity),
          depreciation_percentage: Number(og.depreciation_percentage),
        })),
        advance_amount: Number(advanceAmount) || 0,
        maker_id: makerId || null,
        expected_delivery_date: expectedDate ? expectedDate : null,
        notes: notes.trim(),
      };

      const res = await fetch('/shop/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Could not create order');
        return;
      }

      router.push(`/shop/orders/${data.order.id}`);
      router.refresh();
    } catch {
      setError('Network error while saving order');
    } finally {
      setSubmitting(false);
    }
  }

  const netGoldNeeded =
    preview.summary.total_gold_tola - preview.summary.total_old_gold_tola;

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        {/* Customer Info */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-stone-900">
              1. Customer Information
            </h2>
            <span className="text-xs text-stone-500">
              Identified &amp; tracked by phone number
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-stone-700">
                Phone Number *
              </span>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                onBlur={(e) => lookupCustomer(e.target.value)}
                placeholder="e.g. 9841000001"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-amber-600 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-stone-700">
                Customer Full Name *
              </span>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Sita Sharma"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-amber-600 focus:outline-none"
              />
            </label>
          </div>

          {lookupHint && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900">
              <UserCheck className="h-3.5 w-3.5" />
              <span>{lookupHint}</span>
            </div>
          )}
        </section>

        {/* Daily Rate Snapshot + Gram Helper */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-stone-900">
                2. Order Pricing Rates (Snapshotted)
              </h2>
              <p className="text-xs text-stone-500">
                Pre-filled from daily constants. Changing constants tomorrow will
                never modify this order.
              </p>
            </div>
            {!activeConstant && (
              <Link
                href="/shop"
                className="text-xs font-medium text-amber-800 hover:underline"
              >
                Set shop constants on Shop Desk →
              </Link>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="text-xs font-medium text-stone-700">
                Gold Rate / Tola *
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={goldRate}
                onChange={(e) => setGoldRate(e.target.value)}
                placeholder="e.g. 160000"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm tabular-nums focus:border-amber-600 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-stone-700">
                Default Making / Piece
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={defaultPerPiece}
                onChange={(e) => setDefaultPerPiece(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm tabular-nums focus:border-amber-600 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-stone-700">
                Default Making / Tola
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={defaultPerTola}
                onChange={(e) => setDefaultPerTola(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm tabular-nums focus:border-amber-600 focus:outline-none"
              />
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs text-stone-700">
            <Scale className="h-4 w-4 text-amber-700" />
            <span className="font-medium">Grams → Tola Converter:</span>
            <input
              type="number"
              step="0.001"
              min="0"
              value={gramsHelper}
              onChange={(e) => setGramsHelper(e.target.value)}
              placeholder="grams (e.g. 5.832)"
              className="w-36 rounded-md border border-stone-300 bg-white px-2 py-1 text-xs tabular-nums focus:border-amber-600 focus:outline-none"
            />
            <span className="tabular-nums font-semibold text-stone-900">
              = {formatTola(gramsToTola(Number(gramsHelper) || 0))} tola
            </span>
            <span className="text-stone-500">
              (1 tola = {TOLA_TO_GRAMS} g)
            </span>
          </div>
        </section>

        {/* Jewelry Order Items */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-stone-900">
                3. Jewelry Items
              </h2>
              <p className="text-xs text-stone-500">
                Add one or more pieces. Making charges can be overridden per
                item.
              </p>
            </div>
            <button
              type="button"
              onClick={addItemRow}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Item
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {items.map((item, idx) => {
              const calc = preview.computedItems[idx];
              return (
                <div
                  key={item.key}
                  className="rounded-xl border border-stone-200 bg-stone-50/60 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-stone-600 uppercase">
                      Item #{idx + 1}
                    </span>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItemRow(item.key)}
                        className="inline-flex items-center gap-1 text-xs text-rose-700 hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <label className="block sm:col-span-2">
                      <span className="text-xs font-medium text-stone-700">
                        Jewelry Name *
                      </span>
                      <input
                        type="text"
                        required
                        value={item.item_name}
                        onChange={(e) =>
                          updateItem(item.key, { item_name: e.target.value })
                        }
                        placeholder="e.g. Gold Ring, Bridal Necklace"
                        className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm focus:border-amber-600 focus:outline-none"
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-stone-700">
                        Pieces (Qty) *
                      </span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        required
                        value={item.quantity}
                        onChange={(e) =>
                          updateItem(item.key, { quantity: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm tabular-nums focus:border-amber-600 focus:outline-none"
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-stone-700">
                        Total Gold (Tola) *
                      </span>
                      <input
                        type="number"
                        min="0.0001"
                        step="0.0001"
                        required
                        value={item.gold_tola}
                        onChange={(e) =>
                          updateItem(item.key, { gold_tola: e.target.value })
                        }
                        placeholder="e.g. 0.5"
                        className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm tabular-nums focus:border-amber-600 focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="block">
                      <span className="text-xs font-medium text-stone-700">
                        Purity (Karat or %) *
                      </span>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        step="0.1"
                        required
                        value={item.purity}
                        onChange={(e) =>
                          updateItem(item.key, { purity: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm tabular-nums focus:border-amber-600 focus:outline-none"
                      />
                    </label>

                    <div className="flex items-end sm:col-span-2">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-700">
                        <input
                          type="checkbox"
                          checked={item.override_making}
                          onChange={(e) =>
                            updateItem(item.key, {
                              override_making: e.target.checked,
                              making_charge_per_piece: defaultPerPiece || '0',
                              making_charge_per_tola: defaultPerTola || '0',
                            })
                          }
                          className="h-4 w-4 rounded border-stone-300 text-amber-700 focus:ring-amber-600"
                        />
                        Override default making charges for this item
                      </label>
                    </div>
                  </div>

                  {item.override_making && (
                    <div className="mt-3 grid grid-cols-1 gap-3 rounded-lg border border-amber-200 bg-amber-50/60 p-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="text-xs font-medium text-stone-700">
                          Custom Making / Piece
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.making_charge_per_piece}
                          onChange={(e) =>
                            updateItem(item.key, {
                              making_charge_per_piece: e.target.value,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm tabular-nums"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium text-stone-700">
                          Custom Making / Tola
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.making_charge_per_tola}
                          onChange={(e) =>
                            updateItem(item.key, {
                              making_charge_per_tola: e.target.value,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm tabular-nums"
                        />
                      </label>
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap gap-4 border-t border-stone-200 pt-2.5 text-xs text-stone-600">
                    <span>
                      Gold:{' '}
                      <strong className="tabular-nums text-stone-900">
                        {formatCurrency(calc?.gold_amount ?? 0)}
                      </strong>
                    </span>
                    <span>
                      Making:{' '}
                      <strong className="tabular-nums text-stone-900">
                        {formatCurrency(calc?.total_making_charge ?? 0)}
                      </strong>
                    </span>
                    <span>
                      Line Total:{' '}
                      <strong className="tabular-nums text-amber-900">
                        {formatCurrency(calc?.total_amount ?? 0)}
                      </strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Old Gold Section */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-stone-900">
                4. Old Gold Trade-In (Optional)
              </h2>
              <p className="text-xs text-stone-500">
                Enter old gold brought by the customer and the manually assessed
                depreciation percentage.
              </p>
            </div>
            <button
              type="button"
              onClick={addOldGoldRow}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Old Gold
            </button>
          </div>

          {oldGoldEntries.length === 0 ? (
            <p className="mt-3 text-xs text-stone-500">
              No old gold added for this order.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {oldGoldEntries.map((entry, idx) => {
                const ogCalc = preview.computedOldGold[idx];
                return (
                  <div
                    key={entry.key}
                    className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-emerald-900">
                        Old Gold Entry #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeOldGoldRow(entry.key)}
                        className="inline-flex items-center gap-1 text-xs text-rose-700 hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <label className="block">
                        <span className="text-xs font-medium text-stone-700">
                          Weight (Tola) *
                        </span>
                        <input
                          type="number"
                          step="0.0001"
                          min="0.0001"
                          required
                          value={entry.gold_tola}
                          onChange={(e) =>
                            updateOldGold(entry.key, {
                              gold_tola: e.target.value,
                            })
                          }
                          placeholder="e.g. 0.5"
                          className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm tabular-nums"
                        />
                      </label>

                      <label className="block">
                        <span className="text-xs font-medium text-stone-700">
                          Purity *
                        </span>
                        <input
                          type="number"
                          step="0.1"
                          min="1"
                          max="100"
                          required
                          value={entry.purity}
                          onChange={(e) =>
                            updateOldGold(entry.key, { purity: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm tabular-nums"
                        />
                      </label>

                      <label className="block">
                        <span className="text-xs font-medium text-stone-700">
                          Depreciation % *
                        </span>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          max="100"
                          required
                          value={entry.depreciation_percentage}
                          onChange={(e) =>
                            updateOldGold(entry.key, {
                              depreciation_percentage: e.target.value,
                            })
                          }
                          placeholder="e.g. 20"
                          className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm tabular-nums"
                        />
                      </label>
                    </div>

                    <div className="mt-2.5 text-xs text-emerald-900">
                      Old Gold Credit Value ({100 - (Number(entry.depreciation_percentage) || 0)}% of{' '}
                      {formatTola(Number(entry.gold_tola) || 0)} tola):{' '}
                      <strong className="tabular-nums">
                        {formatCurrency(ogCalc?.total_amount ?? 0)}
                      </strong>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Payment & Maker Timeline */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-stone-900">
            5. Advance Payment &amp; Maker Processing Time
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="text-xs font-medium text-stone-700">
                Cash / Digital Advance Received
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={advanceAmount}
                onChange={(e) => setAdvanceAmount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm tabular-nums focus:border-amber-600 focus:outline-none"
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

            <div>
              <label className="block">
                <span className="text-xs font-medium text-stone-700">
                  Maker Expected Completion Date
                </span>
                <input
                  type="date"
                  value={expectedDate}
                  onChange={(e) => setExpectedDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
                />
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {[2, 3, 5, 7].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setTurnaroundDays(days)}
                    className="rounded border border-stone-300 bg-stone-50 px-2 py-0.5 text-xs text-stone-700 hover:bg-stone-100"
                  >
                    +{days} days
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="mt-4 block">
            <span className="text-xs font-medium text-stone-700">
              Maker Instructions &amp; Order Notes
            </span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ring size, design reference, maker assigned..."
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
            />
          </label>
        </section>
      </div>

      {/* Live Sticky Summary */}
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-stone-900">
            Live Bill &amp; Gold Summary
          </h2>

          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-stone-600">Pieces / Ordered Gold</dt>
              <dd className="font-medium tabular-nums text-stone-900">
                {preview.summary.total_pieces} pc ·{' '}
                {formatTola(preview.summary.total_gold_tola)} tola
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-stone-600">Total Gold Price</dt>
              <dd className="tabular-nums text-stone-900">
                {formatCurrency(preview.summary.total_gold_price)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-stone-600">Total Making Charge</dt>
              <dd className="tabular-nums text-stone-900">
                {formatCurrency(preview.summary.total_making_charge)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-stone-200 pt-2.5 text-base font-bold">
              <dt className="text-stone-900">Grand Total</dt>
              <dd className="tabular-nums text-stone-900">
                {formatCurrency(preview.summary.total_amount)}
              </dd>
            </div>
            <div className="flex justify-between text-stone-600">
              <dt>Less: Cash Advance</dt>
              <dd className="tabular-nums">
                - {formatCurrency(Number(advanceAmount) || 0)}
              </dd>
            </div>
            <div className="flex justify-between text-emerald-700">
              <dt>
                Less: Old Gold ({formatTola(preview.summary.total_old_gold_tola)}{' '}
                tola)
              </dt>
              <dd className="tabular-nums">
                - {formatCurrency(preview.summary.total_old_gold_value)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-stone-200 pt-2.5 text-base font-bold">
              <dt className="text-amber-900">Remaining Balance</dt>
              <dd className="tabular-nums text-amber-900">
                {formatCurrency(preview.summary.remaining_amount)}
              </dd>
            </div>
          </dl>

          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-950">
            <div className="font-semibold">Net Gold Impact</div>
            <div className="mt-1 tabular-nums">
              {netGoldNeeded <= 0
                ? netGoldNeeded < 0
                  ? `0 tola needed (+${formatTola(Math.abs(netGoldNeeded))} tola surplus from old gold)`
                  : '0 tola needed (100% covered by old gold)'
                : `${formatTola(netGoldNeeded)} tola new gold needed`}
            </div>
          </div>

          {error && (
            <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !dbConfigured}
            className="mt-5 w-full rounded-xl bg-amber-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting
              ? 'Creating Order & Generating Bill...'
              : 'Place Order & Generate Bill'}
          </button>

          {!dbConfigured && (
            <p className="mt-2 text-center text-xs text-amber-800">
              Configure MONGODB_URI in .env.local to save orders.
            </p>
          )}
        </div>
      </aside>
    </form>
  );
}
