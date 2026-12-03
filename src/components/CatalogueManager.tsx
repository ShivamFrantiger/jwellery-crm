'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  calculateOrderItemPricing,
  formatCurrency,
  formatPurity,
  formatTola,
  tolaToGrams,
} from '@/lib/pricing';
import type { CatalogItemDTO } from '@/lib/types';

const CATEGORY_OPTIONS = ['Jewellery', 'Gemstone'] as const;

export function CatalogueManager({
  items,
  goldRatePerTola,
  defaultMakingPerPiece = 0,
  defaultMakingPerTola = 0,
}: {
  items: CatalogItemDTO[];
  goldRatePerTola: number;
  defaultMakingPerPiece?: number;
  defaultMakingPerTola?: number;
}) {
  const router = useRouter();

  const [name, setName] = useState('');
  const [type, setType] = useState<string>(CATEGORY_OPTIONS[0]);
  const [purity, setPurity] = useState('22');
  const [goldTola, setGoldTola] = useState('');
  const [makingPerPiece, setMakingPerPiece] = useState(
    String(defaultMakingPerPiece)
  );
  const [makingPerTola, setMakingPerTola] = useState(
    String(defaultMakingPerTola)
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [activeType, setActiveType] = useState('all');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState('');
  const [editPurity, setEditPurity] = useState('');
  const [editGoldTola, setEditGoldTola] = useState('');
  const [editMakingPiece, setEditMakingPiece] = useState('0');
  const [editMakingTola, setEditMakingTola] = useState('0');

  const types = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) set.add(item.type);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (activeType !== 'all' && item.type !== activeType) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.type.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [items, activeType, search]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch('/shop/api/catalogue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          type: type.trim(),
          purity: Number(purity),
          gold_tola: Number(goldTola),
          making_charge_per_piece: Number(makingPerPiece) || 0,
          making_charge_per_tola: Number(makingPerTola) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not create catalogue item');
        return;
      }
      setName('');
      setType(CATEGORY_OPTIONS[0]);
      setGoldTola('');
      setMakingPerPiece(String(defaultMakingPerPiece));
      setMakingPerTola(String(defaultMakingPerTola));
      setMessage(`Added "${data.item.name}" to the catalogue.`);
      router.refresh();
    } catch {
      setError('Network error while creating catalogue item');
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(item: CatalogItemDTO) {
    setEditingId(item.id);
    setEditName(item.name);
    setEditType(item.type);
    setEditPurity(String(item.purity));
    setEditGoldTola(String(item.gold_tola));
    setEditMakingPiece(String(item.making_charge_per_piece));
    setEditMakingTola(String(item.making_charge_per_tola));
    setError(null);
    setMessage(null);
  }

  async function handleUpdate(e: React.FormEvent, itemId: string) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch(`/shop/api/catalogue/${itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName.trim(),
          type: editType.trim(),
          purity: Number(editPurity),
          gold_tola: Number(editGoldTola),
          making_charge_per_piece: Number(editMakingPiece) || 0,
          making_charge_per_tola: Number(editMakingTola) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not update catalogue item');
        return;
      }
      setEditingId(null);
      setMessage(`Updated "${data.item.name}".`);
      router.refresh();
    } catch {
      setError('Network error while updating catalogue item');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(item: CatalogItemDTO) {
    if (!confirm(`Delete "${item.name}" from the catalogue?`)) return;
    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch(`/shop/api/catalogue/${item.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not delete catalogue item');
        return;
      }
      setMessage(`Deleted "${item.name}".`);
      router.refresh();
    } catch {
      setError('Network error while deleting catalogue item');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Add Catalogue Item Form */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-amber-700" />
          <h2 className="text-base font-semibold text-stone-900">
            Add Pre-Built Item
          </h2>
        </div>
        <p className="mt-0.5 text-xs text-stone-500">
          Define the item&apos;s name, type, carat, weight in tola, and optional
          making charges.
        </p>

        <form
          onSubmit={handleCreate}
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-6"
        >
          <label className="block sm:col-span-2">
            <span className="text-xs font-medium text-stone-700">
              Item Name *
            </span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Classic Gold Band"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-stone-700">
              Category *
            </span>
            <select
              required
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-medium text-stone-700">
              Carat / Purity *
            </span>
            <input
              type="number"
              min="1"
              max="100"
              step="0.1"
              required
              value={purity}
              onChange={(e) => setPurity(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm tabular-nums focus:border-amber-600 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-stone-700">
              Weight (Tola) *
            </span>
            <input
              type="number"
              min="0.0001"
              step="0.0001"
              required
              value={goldTola}
              onChange={(e) => setGoldTola(e.target.value)}
              placeholder="e.g. 0.5"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm tabular-nums focus:border-amber-600 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-stone-700">
              Making / Piece
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={makingPerPiece}
              onChange={(e) => setMakingPerPiece(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm tabular-nums focus:border-amber-600 focus:outline-none"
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
              value={makingPerTola}
              onChange={(e) => setMakingPerTola(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm tabular-nums focus:border-amber-600 focus:outline-none"
            />
          </label>

          <div className="flex items-end sm:col-span-5">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {submitting ? 'Adding...' : 'Add to Catalogue'}
            </button>
          </div>
        </form>

        {error && (
          <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </p>
        )}
        {message && (
          <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {message}
          </p>
        )}
      </section>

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
              placeholder="Search items..."
              className="w-full rounded-lg border border-stone-300 py-1.5 pr-3 pl-9 text-sm focus:border-amber-600 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Catalogue Items Grid */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-10 text-center text-sm text-stone-600">
          {items.length === 0
            ? 'No pre-built items in the catalogue yet. Add your first item above.'
            : 'No catalogue items match your current filter.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => {
            const isEditing = editingId === item.id;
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
                className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => handleUpdate(e, item.id)}
                    className="space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-stone-600 uppercase">
                        Edit Item
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="text-stone-400 hover:text-stone-700"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Item Name"
                      className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        required
                        value={editType}
                        onChange={(e) => setEditType(e.target.value)}
                        placeholder="Type"
                        className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm"
                      />
                      <input
                        type="number"
                        min="1"
                        max="100"
                        step="0.1"
                        required
                        value={editPurity}
                        onChange={(e) => setEditPurity(e.target.value)}
                        placeholder="Carat"
                        className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm tabular-nums"
                      />
                      <input
                        type="number"
                        min="0.0001"
                        step="0.0001"
                        required
                        value={editGoldTola}
                        onChange={(e) => setEditGoldTola(e.target.value)}
                        placeholder="Tola"
                        className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm tabular-nums"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={editMakingPiece}
                        onChange={(e) => setEditMakingPiece(e.target.value)}
                        placeholder="Making / Piece"
                        className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm tabular-nums"
                      />
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={editMakingTola}
                        onChange={(e) => setEditMakingTola(e.target.value)}
                        placeholder="Making / Tola"
                        className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm tabular-nums"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
                    >
                      Save Changes
                    </button>
                  </form>
                ) : (
                  <>
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-block rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-900">
                            {item.type}
                          </span>
                          <h3 className="mt-1.5 text-base font-semibold text-stone-900">
                            {item.name}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            title="Edit item"
                            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            title="Delete item"
                            className="rounded-lg p-1.5 text-stone-500 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-stone-600">
                        <div>
                          <dt className="text-stone-400">Carat / Purity</dt>
                          <dd className="font-semibold text-stone-900">
                            {formatPurity(item.purity)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-stone-400">Weight</dt>
                          <dd className="font-semibold tabular-nums text-stone-900">
                            {formatTola(item.gold_tola)} tola (
                            {tolaToGrams(item.gold_tola)} g)
                          </dd>
                        </div>
                        <div>
                          <dt className="text-stone-400">Making / Piece</dt>
                          <dd className="tabular-nums text-stone-800">
                            {formatCurrency(item.making_charge_per_piece)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-stone-400">Making / Tola</dt>
                          <dd className="tabular-nums text-stone-800">
                            {formatCurrency(item.making_charge_per_tola)}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3 text-xs">
                      <span className="font-mono text-[11px] text-stone-400">
                        ID: {item.id.slice(-8).toUpperCase()}
                      </span>
                      {est ? (
                        <span className="font-semibold tabular-nums text-amber-900">
                          Est. {formatCurrency(est.total_amount)}
                        </span>
                      ) : (
                        <span className="text-stone-400">Rate not set</span>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
