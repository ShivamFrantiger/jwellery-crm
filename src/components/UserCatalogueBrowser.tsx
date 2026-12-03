'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, MessageSquare, Minus, Plus, Search, ShoppingBag, Sparkles } from 'lucide-react';
import {
  calculateOrderItemPricing,
  formatCurrency,
  formatPurity,
  formatTola,
  tolaToGrams,
} from '@/lib/pricing';
import type { CatalogItemDTO } from '@/lib/types';
import { openUserInquiryWithItem } from './UserInquiryWidget';

export function UserCatalogueBrowser({
  items,
  goldRatePerTola,
}: {
  items: CatalogItemDTO[];
  goldRatePerTola: number;
}) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [activeType, setActiveType] = useState('all');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const types = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) set.add(item.type);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (activeType !== 'all' && item.type !== activeType) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.type.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, activeType, search]);

  const selectedEntries = useMemo(() => {
    const byId = new Map(items.map((item) => [item.id, item]));
    return Object.entries(quantities)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => ({ item: byId.get(id), qty }))
      .filter((entry): entry is { item: CatalogItemDTO; qty: number } =>
        Boolean(entry.item)
      );
  }, [items, quantities]);

  const totalSelectedPieces = selectedEntries.reduce(
    (sum, entry) => sum + entry.qty,
    0
  );

  const estimatedSelectionTotal = useMemo(() => {
    if (goldRatePerTola <= 0) return null;
    return selectedEntries.reduce((sum, { item, qty }) => {
      const pricing = calculateOrderItemPricing({
        quantity: qty,
        gold_tola: item.gold_tola * qty,
        gold_rate_per_tola: goldRatePerTola,
        making_charge_per_piece: item.making_charge_per_piece,
        making_charge_per_tola: item.making_charge_per_tola,
      });
      return sum + pricing.total_amount;
    }, 0);
  }, [selectedEntries, goldRatePerTola]);

  function setItemQty(id: string, nextQty: number) {
    setQuantities((prev) => {
      const copy = { ...prev };
      if (nextQty <= 0) {
        delete copy[id];
      } else {
        copy[id] = nextQty;
      }
      return copy;
    });
  }

  async function submitOrder(
    orderItems: Array<{ catalog_item_id: string; quantity: number }>
  ) {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/user/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: orderItems,
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not place your order');
        return;
      }
      router.push(`/user/orders/${data.order.id}`);
      router.refresh();
    } catch {
      setError('Network error while placing order');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 pb-24">
      {/* Filter & Search Bar */}
      <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveType('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                activeType === 'all'
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              All ({items.length})
            </button>
            {types.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setActiveType(t)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeType === t
                    ? 'bg-amber-700 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search jewelry..."
              className="w-full rounded-lg border border-stone-300 py-1.5 pr-3 pl-9 text-sm focus:border-amber-600 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
          {error}
        </p>
      )}

      {/* Catalogue Grid */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-10 text-center text-sm text-stone-600">
          <p>
            {items.length === 0
              ? 'No pre-built items are in the catalogue yet.'
              : 'No items match your filter.'}
          </p>
          <Link
            href="/user/orders/new"
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-amber-800 hover:underline"
          >
            Request a custom jewelry order instead →
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => {
            const qty = quantities[item.id] ?? 0;
            const est =
              goldRatePerTola > 0
                ? calculateOrderItemPricing({
                    quantity: 1,
                    gold_tola: item.gold_tola,
                    gold_rate_per_tola: goldRatePerTola,
                    making_charge_per_piece: item.making_charge_per_piece,
                    making_charge_per_tola: item.making_charge_per_tola,
                  })
                : null;

            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition-colors ${
                  qty > 0
                    ? 'border-amber-500 ring-1 ring-amber-500/30'
                    : 'border-stone-200'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-block rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-900">
                      {item.type}
                    </span>
                    <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-semibold text-stone-700">
                      {formatPurity(item.purity)}
                    </span>
                  </div>

                  <h3 className="mt-2 text-base font-semibold text-stone-900">
                    {item.name}
                  </h3>

                  <div className="mt-2 text-xs text-stone-600">
                    Weight:{' '}
                    <span className="font-semibold tabular-nums text-stone-900">
                      {formatTola(item.gold_tola)} tola
                    </span>{' '}
                    <span className="text-stone-400">
                      ({tolaToGrams(item.gold_tola)} g)
                    </span>
                  </div>

                  {est ? (
                    <div className="mt-3 text-lg font-bold tabular-nums text-amber-900">
                      {formatCurrency(est.total_amount)}
                      <span className="ml-1 text-xs font-normal text-stone-500">
                        est.
                      </span>
                    </div>
                  ) : (
                    <div className="mt-3 text-xs text-stone-500">
                      Price confirmed by shop
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-stone-100 pt-3">
                  {qty === 0 ? (
                    <>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() =>
                          submitOrder([
                            { catalog_item_id: item.id, quantity: 1 },
                          ])
                        }
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-700 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Order Now
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => setItemQty(item.id, 1)}
                        className="inline-flex items-center justify-center rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
                      >
                        + Select
                      </button>
                      <button
                        type="button"
                        onClick={() => openUserInquiryWithItem(item)}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs font-medium text-amber-900 hover:bg-amber-100"
                        title="Ask the shop about this item"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        Inquire
                      </button>
                    </>
                  ) : (
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-900">
                        <Check className="h-3.5 w-3.5" />
                        Selected
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setItemQty(item.id, qty - 1)}
                          className="rounded-lg border border-stone-300 p-1.5 text-stone-700 hover:bg-stone-100"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-6 text-center text-sm font-semibold tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => setItemQty(item.id, qty + 1)}
                          className="rounded-lg border border-stone-300 p-1.5 text-stone-700 hover:bg-stone-100"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sticky Selection Bar for Multi-Item Orders */}
      {selectedEntries.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-amber-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
          <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-900">
                <ShoppingBag className="h-5 w-5" />
              </span>
              <div>
                <div className="text-sm font-semibold text-stone-900">
                  {totalSelectedPieces} piece(s) selected
                  {estimatedSelectionTotal !== null && (
                    <span className="ml-2 text-amber-900 tabular-nums">
                      · Est. {formatCurrency(estimatedSelectionTotal)}
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional note (e.g. ring size)..."
                  className="mt-1 w-full rounded-md border border-stone-300 px-2.5 py-1 text-xs focus:border-amber-600 focus:outline-none sm:w-64"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                submitOrder(
                  selectedEntries.map(({ item, qty }) => ({
                    catalog_item_id: item.id,
                    quantity: qty,
                  }))
                )
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-amber-800 disabled:opacity-50"
            >
              {submitting ? 'Placing Order...' : 'Place Order'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
