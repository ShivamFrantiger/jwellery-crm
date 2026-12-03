'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  Power,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { formatDisplayDateTime } from '@/lib/date';
import type { EmployeeOverviewDTO } from '@/lib/types';

export function EmployeesManager({
  employees,
}: {
  employees: EmployeeOverviewDTO[];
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

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch('/shop/api/employees', {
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
        setError(data.error || 'Could not add employee');
        return;
      }
      setName('');
      setPhone('');
      setAddress('');
      setMessage(
        `Added employee "${data.employee.name}". They can now sign in at /employee/login with their mobile number.`
      );
      router.refresh();
    } catch {
      setError('Network error while adding employee');
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(employee: EmployeeOverviewDTO) {
    setEditingId(employee.id);
    setEditName(employee.name);
    setEditPhone(employee.phone);
    setEditAddress(employee.address);
    setError(null);
    setMessage(null);
  }

  async function handleUpdate(e: React.FormEvent, employeeId: string) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch(`/shop/api/employees/${employeeId}`, {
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
        setError(data.error || 'Could not update employee');
        return;
      }
      setEditingId(null);
      setMessage(`Updated employee "${data.employee.name}".`);
      router.refresh();
    } catch {
      setError('Network error while updating employee');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(employee: EmployeeOverviewDTO) {
    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch(`/shop/api/employees/${employee.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !employee.is_active }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not update employee status');
        return;
      }
      setMessage(
        data.employee.is_active
          ? `Reactivated "${data.employee.name}" for inquiry assignments and login.`
          : `Deactivated "${data.employee.name}". Existing customer threads remain preserved.`
      );
      router.refresh();
    } catch {
      setError('Network error while updating employee status');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(employee: EmployeeOverviewDTO) {
    if (!confirm(`Delete employee "${employee.name}"?`)) return;
    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch(`/shop/api/employees/${employee.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not delete employee');
        return;
      }
      setMessage(`Deleted employee "${employee.name}".`);
      router.refresh();
    } catch {
      setError('Network error while deleting employee');
    } finally {
      setSubmitting(false);
    }
  }

  const activeCount = employees.filter((e) => e.is_active).length;
  const totalAssigned = employees.reduce(
    (sum, e) => sum + e.assigned_users_count,
    0
  );

  return (
    <div className="space-y-6">
      {/* Add Employee Form */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-amber-700" />
            <h2 className="text-base font-semibold text-stone-900">
              Add Shop Employee
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs text-stone-500">
            <span>
              Active: <strong className="text-stone-900">{activeCount}</strong>
            </span>
            <span>
              Total Assigned Users:{' '}
              <strong className="text-stone-900">{totalAssigned}</strong>
            </span>
          </div>
        </div>
        <p className="mt-0.5 text-xs text-stone-500">
          Employees handle customer inquiries. New inquiries are automatically
          balanced across active employees and stick 1-to-1 with each customer.
        </p>

        <form
          onSubmit={handleCreate}
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4"
        >
          <label className="block">
            <span className="text-xs font-medium text-stone-700">
              Employee Name *
            </span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Anjali Verma"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-stone-700">
              Mobile Number *
            </span>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 9841000010"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-stone-700">
              Address
            </span>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Branch / home address"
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
              {submitting ? 'Adding...' : 'Add Employee'}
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

      {/* Employees List */}
      {employees.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white/70 p-10 text-center text-sm text-stone-500">
          No employees added yet. Add at least one employee above so customers
          can send inquiries from the client portal.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {employees.map((employee) => {
            const isEditing = editingId === employee.id;

            return (
              <section
                key={employee.id}
                className={`rounded-2xl border bg-white p-5 shadow-xs ${
                  employee.is_active
                    ? 'border-stone-200'
                    : 'border-stone-200 bg-stone-50/70 opacity-85'
                }`}
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => handleUpdate(e, employee.id)}
                    className="space-y-3"
                  >
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        required
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Employee Name"
                        className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
                      />
                      <input
                        type="tel"
                        required
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        placeholder="Mobile Number"
                        className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                    <input
                      type="text"
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      placeholder="Address"
                      className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-800"
                      >
                        Save Changes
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
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-stone-900">
                            {employee.name}
                          </h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              employee.is_active
                                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                : 'bg-stone-200 text-stone-700'
                            }`}
                          >
                            {employee.is_active ? 'Active' : 'Deactivated'}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
                          <span className="inline-flex items-center gap-1 font-mono text-stone-800">
                            <Phone className="h-3 w-3 text-stone-400" />
                            {employee.phone}
                          </span>
                          {employee.address && (
                            <span className="inline-flex items-center gap-1 text-stone-500">
                              <MapPin className="h-3 w-3 text-stone-400" />
                              {employee.address}
                            </span>
                          )}
                        </div>
                      </div>

                      <span className="font-mono text-[11px] text-stone-400">
                        ID: {employee.id.slice(-6).toUpperCase()}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-stone-50 p-3 text-center">
                      <div>
                        <div className="flex items-center justify-center gap-1 text-[11px] text-stone-500">
                          <Users className="h-3 w-3" />
                          Users
                        </div>
                        <div className="mt-0.5 text-sm font-bold tabular-nums text-stone-900">
                          {employee.assigned_users_count}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-stone-500">
                          Open Chats
                        </div>
                        <div className="mt-0.5 text-sm font-bold tabular-nums text-amber-800">
                          {employee.open_threads_count}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-stone-500">Unread</div>
                        <div className="mt-0.5 text-sm font-bold tabular-nums text-sky-700">
                          {employee.unread_messages_count}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 text-[11px] text-stone-500">
                      Last assigned:{' '}
                      {employee.last_assigned_at
                        ? formatDisplayDateTime(employee.last_assigned_at)
                        : 'Never'}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
                      <Link
                        href={`/shop/inquiries?employeeId=${employee.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        View Chats
                      </Link>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(employee)}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                        >
                          <Pencil className="h-3 w-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(employee)}
                          disabled={submitting}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                        >
                          <Power className="h-3 w-3" />
                          {employee.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                        {employee.assigned_users_count === 0 && (
                          <button
                            type="button"
                            onClick={() => handleDelete(employee)}
                            disabled={submitting}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
