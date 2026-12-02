'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Hammer,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { formatDisplayDate } from '@/lib/date';
import { formatPurity, formatTola } from '@/lib/pricing';
import type { MakerWorkloadDTO } from '@/lib/types';

export function MakersManager({
  makers,
  today,
}: {
  makers: MakerWorkloadDTO[];
  today: string;
}) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [showCompletedFor, setShowCompletedFor] = useState<Record<string, boolean>>({});

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch('/shop/api/makers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not create maker');
        return;
      }
      setName('');
      setPhone('');
      setAddress('');
      setMessage(`Added maker "${data.maker.name}".`);
      router.refresh();
    } catch {
      setError('Network error while creating maker');
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(maker: MakerWorkloadDTO) {
    setEditingId(maker.id);
    setEditName(maker.name);
    setEditPhone(maker.phone);
    setEditAddress(maker.address);
    setError(null);
    setMessage(null);
  }

  async function handleUpdate(e: React.FormEvent, makerId: string) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch(`/shop/api/makers/${makerId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName.trim(),
          phone: editPhone.trim(),
          address: editAddress.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not update maker');
        return;
      }
      setEditingId(null);
      setMessage(`Updated maker "${data.maker.name}".`);
      router.refresh();
    } catch {
      setError('Network error while updating maker');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(maker: MakerWorkloadDTO) {
    if (!confirm(`Delete maker "${maker.name}"?`)) return;
    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch(`/shop/api/makers/${maker.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not delete maker');
        return;
      }
      setMessage(`Deleted maker "${maker.name}".`);
      router.refresh();
    } catch {
      setError('Network error while deleting maker');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Add Maker Form */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <Hammer className="h-4 w-4 text-amber-700" />
          <h2 className="text-base font-semibold text-stone-900">
            Add New Maker
          </h2>
        </div>
        <p className="mt-0.5 text-xs text-stone-500">
          Enter the maker&apos;s name and phone number. Address is optional.
        </p>

        <form
          onSubmit={handleCreate}
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4"
        >
          <label className="block">
            <span className="text-xs font-medium text-stone-700">
              Maker Name *
            </span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ramesh Sunar"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-stone-700">
              Phone Number *
            </span>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 9841000002"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-stone-700">
              Address (Optional)
            </span>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Workshop / area"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
            />
          </label>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {submitting ? 'Adding...' : 'Add Maker'}
            </button>
          </div>
        </form>

        {message && (
          <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {message}
          </p>
        )}
        {error && (
          <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </p>
        )}
      </section>

      {/* Makers List & Active Work */}
      {makers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white/70 p-10 text-center text-sm text-stone-500">
          No makers added yet. Add your first maker above to assign jewelry
          orders.
        </div>
      ) : (
        <div className="space-y-4">
          {makers.map((maker) => {
            const isEditing = editingId === maker.id;
            const showCompleted = Boolean(showCompletedFor[maker.id]);

            return (
              <section
                key={maker.id}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => handleUpdate(e, maker.id)}
                    className="grid grid-cols-1 gap-3 sm:grid-cols-4"
                  >
                    <input
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Maker Name"
                      className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
                    />
                    <input
                      type="tel"
                      required
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      placeholder="Phone"
                      className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      placeholder="Address (optional)"
                      className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-800"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs text-stone-700 hover:bg-stone-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col justify-between gap-3 border-b border-stone-100 pb-4 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-lg font-bold text-stone-900">
                          {maker.name}
                        </h3>
                        <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-0.5 font-mono text-xs text-stone-700">
                          <Phone className="h-3 w-3 text-stone-500" />
                          {maker.phone}
                        </span>
                        {maker.address && (
                          <span className="inline-flex items-center gap-1 text-xs text-stone-500">
                            <MapPin className="h-3 w-3" />
                            {maker.address}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-stone-600">
                        <span>
                          Active:{' '}
                          <strong className="text-sky-800">
                            {maker.active_orders_count} order(s)
                          </strong>
                        </span>
                        <span>
                          In Hand:{' '}
                          <strong className="tabular-nums text-stone-900">
                            {formatTola(maker.active_gold_tola)} tola (
                            {maker.active_pieces} pc)
                          </strong>
                        </span>
                        <span>
                          Completed:{' '}
                          <strong className="text-emerald-700">
                            {maker.completed_orders_count}
                          </strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/shop/orders?makerId=${maker.id}`}
                        className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                      >
                        All Orders
                      </Link>
                      <button
                        type="button"
                        onClick={() => startEdit(maker)}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(maker)}
                        disabled={submitting}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </div>
                  </div>
                )}

                {/* Currently Working On */}
                <div className="mt-4">
                  <div className="text-xs font-semibold tracking-wide text-stone-500 uppercase">
                    Currently Working On ({maker.active_orders.length})
                  </div>

                  {maker.active_orders.length === 0 ? (
                    <p className="mt-2 text-xs text-stone-500">
                      No active jewelry orders assigned right now.
                    </p>
                  ) : (
                    <div className="mt-2.5 grid grid-cols-1 gap-3 md:grid-cols-2">
                      {maker.active_orders.map((order) => {
                        const isOverdue =
                          order.expected_delivery_date &&
                          order.expected_delivery_date.slice(0, 10) < today;
                        return (
                          <div
                            key={order.id}
                            className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <Link
                                  href={`/shop/orders/${order.id}`}
                                  className="text-sm font-semibold text-stone-900 hover:text-amber-800 hover:underline"
                                >
                                  {order.customer_name}
                                </Link>
                                <span className="ml-2 font-mono text-xs text-stone-500">
                                  #{order.id.slice(-6).toUpperCase()}
                                </span>
                                {order.customer_phone && (
                                  <div className="text-xs text-stone-500">
                                    {order.customer_phone}
                                  </div>
                                )}
                              </div>
                              <StatusBadge status={order.status} />
                            </div>

                            <ul className="mt-2 space-y-1 border-t border-stone-200/80 pt-2 text-xs text-stone-700">
                              {order.items.map((item) => (
                                <li
                                  key={item.id}
                                  className="flex items-center justify-between"
                                >
                                  <span className="font-medium text-stone-800">
                                    {item.item_name} × {item.quantity}
                                  </span>
                                  <span className="tabular-nums text-stone-600">
                                    {formatTola(item.gold_tola)} tola ·{' '}
                                    {formatPurity(item.purity)}
                                  </span>
                                </li>
                              ))}
                            </ul>

                            <div className="mt-2.5 flex items-center justify-between border-t border-stone-200/80 pt-2 text-xs">
                              <span
                                className={
                                  isOverdue
                                    ? 'font-semibold text-rose-700'
                                    : 'text-stone-500'
                                }
                              >
                                Expected:{' '}
                                {formatDisplayDate(order.expected_delivery_date)}
                                {isOverdue ? ' (Overdue)' : ''}
                              </span>
                              <Link
                                href={`/shop/orders/${order.id}`}
                                className="font-medium text-amber-800 hover:underline"
                              >
                                Manage Order →
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Optional Completed History Toggle */}
                {maker.completed_orders.length > 0 && (
                  <div className="mt-4 border-t border-stone-100 pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setShowCompletedFor((prev) => ({
                          ...prev,
                          [maker.id]: !prev[maker.id],
                        }))
                      }
                      className="text-xs font-medium text-stone-600 hover:text-stone-900"
                    >
                      {showCompleted ? 'Hide' : 'Show'} completed orders (
                      {maker.completed_orders.length})
                    </button>

                    {showCompleted && (
                      <div className="mt-2 space-y-1.5 text-xs text-stone-600">
                        {maker.completed_orders.map((order) => (
                          <div
                            key={order.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-stone-50 px-3 py-2"
                          >
                            <span>
                              <Link
                                href={`/shop/orders/${order.id}`}
                                className="font-medium text-stone-800 hover:underline"
                              >
                                #{order.id.slice(-6).toUpperCase()} ·{' '}
                                {order.customer_name}
                              </Link>{' '}
                              —{' '}
                              {order.items
                                .map((i) => `${i.item_name} (${i.quantity})`)
                                .join(', ')}
                            </span>
                            <StatusBadge status={order.status} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
