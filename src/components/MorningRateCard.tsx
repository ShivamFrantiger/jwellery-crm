'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Coins, Pencil } from 'lucide-react';
import { formatDisplayDateTime, toDateInputValue } from '@/lib/date';
import { formatCurrency } from '@/lib/pricing';
import type { ConstantDTO } from '@/lib/types';

interface MorningRateCardProps {
  initialConstant: ConstantDTO | null;
  todayDate: string;
  dbConfigured: boolean;
}

export function MorningRateCard({
  initialConstant,
  todayDate,
  dbConfigured,
}: MorningRateCardProps) {
  const router = useRouter();
  const updatedToday =
    Boolean(initialConstant) &&
    toDateInputValue(initialConstant?.updated_at) === todayDate;

  const [editing, setEditing] = useState(!initialConstant);
  const [goldRate, setGoldRate] = useState(
    initialConstant ? String(initialConstant.gold_rate_per_tola) : ''
  );
  const [perPiece, setPerPiece] = useState(
    initialConstant ? String(initialConstant.making_charge_per_piece) : ''
  );
  const [perTola, setPerTola] = useState(
    initialConstant ? String(initialConstant.making_charge_per_tola) : ''
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);
    setSaving(true);

    try {
      const res = await fetch('/shop/api/constants', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gold_rate_per_tola: Number(goldRate),
          making_charge_per_piece: Number(perPiece),
          making_charge_per_tola: Number(perTola),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to update rates');
        return;
      }
      setEditing(false);
      setSavedNotice(true);
      router.refresh();
    } catch {
      setError('Network error while saving rates');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
            <Coins className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-stone-900">
                Today&apos;s District Gold Rate &amp; Default Making Charges
              </h2>
              {updatedToday ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Updated Today
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {initialConstant
                    ? 'Needs Morning Update'
                    : 'Not Configured Yet'}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-stone-500">
              {initialConstant
                ? `Last updated: ${formatDisplayDateTime(initialConstant.updated_at)}. Historical orders stay locked at their creation rate.`
                : 'Enter today’s district market gold rate per tola and default making charges.'}
            </p>
          </div>
        </div>

        {!editing && (
          <button
            type="button"
            onClick={() => {
              setSavedNotice(false);
              setEditing(true);
            }}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-100"
          >
            <Pencil className="h-3.5 w-3.5" />
            Update Morning Rates
          </button>
        )}
      </div>

      {savedNotice && (
        <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          Daily gold rate and making defaults saved. New orders will automatically use these values.
        </p>
      )}

      {!editing && initialConstant ? (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5">
            <div className="text-xs font-medium text-stone-500">
              Gold Rate (per 1 Tola)
            </div>
            <div className="mt-1 text-xl font-bold tabular-nums text-amber-900">
              {formatCurrency(initialConstant.gold_rate_per_tola)}
            </div>
          </div>
          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5">
            <div className="text-xs font-medium text-stone-500">
              Default Making (per Piece)
            </div>
            <div className="mt-1 text-xl font-bold tabular-nums text-stone-900">
              {formatCurrency(initialConstant.making_charge_per_piece)}
            </div>
          </div>
          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5">
            <div className="text-xs font-medium text-stone-500">
              Default Making (per Tola)
            </div>
            <div className="mt-1 text-xl font-bold tabular-nums text-stone-900">
              {formatCurrency(initialConstant.making_charge_per_tola)}
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="text-xs font-medium text-stone-700">
                Gold Rate per Tola
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={goldRate}
                onChange={(e) => setGoldRate(e.target.value)}
                placeholder="e.g. 160000"
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm tabular-nums text-stone-900 focus:border-amber-600 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-stone-700">
                Making Charge per Piece
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={perPiece}
                onChange={(e) => setPerPiece(e.target.value)}
                placeholder="e.g. 1500"
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm tabular-nums text-stone-900 focus:border-amber-600 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-stone-700">
                Making Charge per Tola
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={perTola}
                onChange={(e) => setPerTola(e.target.value)}
                placeholder="e.g. 4000"
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm tabular-nums text-stone-900 focus:border-amber-600 focus:outline-none"
              />
            </label>
          </div>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={saving || !dbConfigured}
              className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? 'Saving Rates...' : 'Save Today’s Rates'}
            </button>
            {initialConstant && (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
