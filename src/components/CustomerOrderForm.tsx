'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2 } from 'lucide-react';

interface ItemDraft {
  key: string;
  item_name: string;
  quantity: string;
  gold_tola: string;
  purity: string;
}

interface OldGoldDraft {
  key: string;
  gold_tola: string;
  purity: string;
}

function makeKey(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function CustomerOrderForm() {
  const router = useRouter();

  const [items, setItems] = useState<ItemDraft[]>([
    {
      key: 'item-1',
      item_name: '',
      quantity: '1',
      gold_tola: '',
      purity: '22',
    },
  ]);
  const [oldGoldEntries, setOldGoldEntries] = useState<OldGoldDraft[]>([]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addItemRow() {
    setItems((prev) => [
      ...prev,
      { key: makeKey('item'), item_name: '', quantity: '1', gold_tola: '', purity: '22' },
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
      { key: makeKey('og'), gold_tola: '', purity: '22' },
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const payload = {
        items: items.map((item) => ({
          item_name: item.item_name.trim(),
          quantity: Number(item.quantity),
          gold_tola: Number(item.gold_tola),
          purity: Number(item.purity),
        })),
        old_gold_entries: oldGoldEntries.map((og) => ({
          gold_tola: Number(og.gold_tola),
          purity: Number(og.purity),
        })),
        notes: notes.trim(),
      };

      const res = await fetch('/user/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Could not submit your request');
        return;
      }

      router.push(`/user/orders/${data.order.id}`);
      router.refresh();
    } catch {
      setError('Network error while submitting request');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-stone-900">
              Jewelry Items
            </h2>
            <p className="text-xs text-stone-500">
              Tell us what you&apos;d like made. The shop will set pricing and
              confirm your order before it starts.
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
          {items.map((item, idx) => (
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
                    onChange={(e) => updateItem(item.key, { item_name: e.target.value })}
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
                    onChange={(e) => updateItem(item.key, { quantity: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm tabular-nums focus:border-amber-600 focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-stone-700">
                    Approx. Gold (Tola) *
                  </span>
                  <input
                    type="number"
                    min="0.0001"
                    step="0.0001"
                    required
                    value={item.gold_tola}
                    onChange={(e) => updateItem(item.key, { gold_tola: e.target.value })}
                    placeholder="e.g. 0.5"
                    className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm tabular-nums focus:border-amber-600 focus:outline-none"
                  />
                </label>
              </div>

              <div className="mt-3">
                <label className="block sm:w-1/3">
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
                    onChange={(e) => updateItem(item.key, { purity: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm tabular-nums focus:border-amber-600 focus:outline-none"
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-stone-900">
              Old Gold Trade-In (Optional)
            </h2>
            <p className="text-xs text-stone-500">
              If you&apos;ll bring old gold to trade in, let us know the
              approximate weight and purity. The shop will assess and value it
              in person.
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
            No old gold added for this request.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {oldGoldEntries.map((entry, idx) => (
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

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-medium text-stone-700">
                      Approx. Weight (Tola) *
                    </span>
                    <input
                      type="number"
                      step="0.0001"
                      min="0.0001"
                      required
                      value={entry.gold_tola}
                      onChange={(e) => updateOldGold(entry.key, { gold_tola: e.target.value })}
                      placeholder="e.g. 0.5"
                      className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-stone-700">
                      Approx. Purity *
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      min="1"
                      max="100"
                      required
                      value={entry.purity}
                      onChange={(e) => updateOldGold(entry.key, { purity: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm tabular-nums"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <label className="block">
          <span className="text-xs font-medium text-stone-700">
            Notes / Design Details
          </span>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ring size, design reference, any special instructions..."
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
          />
        </label>
      </section>

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-xl bg-amber-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting ? 'Submitting Request...' : 'Submit Order Request'}
      </button>
    </form>
  );
}
