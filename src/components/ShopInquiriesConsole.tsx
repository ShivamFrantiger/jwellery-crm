'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Gem,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  Send,
  UserCheck,
} from 'lucide-react';
import { formatDisplayDateTime } from '@/lib/date';
import { formatPurity, formatTola, tolaToGrams } from '@/lib/pricing';
import type {
  EmployeeOverviewDTO,
  ShopInquiryThreadDetailDTO,
  ShopInquiryThreadSummaryDTO,
} from '@/lib/types';

export function ShopInquiriesConsole({
  initialThreads,
  employees,
  staffRole,
  initialEmployeeFilter,
  apiBasePath = '/shop/api/inquiries',
}: {
  initialThreads: ShopInquiryThreadSummaryDTO[];
  employees: EmployeeOverviewDTO[];
  staffRole: 'admin' | 'employee';
  initialEmployeeFilter?: string;
  apiBasePath?: string;
}) {
  const [threads, setThreads] =
    useState<ShopInquiryThreadSummaryDTO[]>(initialThreads);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(
    initialThreads[0]?.id ?? null
  );
  const [activeThread, setActiveThread] =
    useState<ShopInquiryThreadDetailDTO | null>(null);

  const [employeeFilter, setEmployeeFilter] = useState(
    initialEmployeeFilter ?? 'all'
  );
  const [search, setSearch] = useState('');
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [updatingThread, setUpdatingThread] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads.filter((t) => {
      if (
        staffRole === 'admin' &&
        employeeFilter !== 'all' &&
        t.employee?.id !== employeeFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        t.customer.name.toLowerCase().includes(q) ||
        t.customer.phone.toLowerCase().includes(q) ||
        t.last_message_preview.toLowerCase().includes(q)
      );
    });
  }, [threads, staffRole, employeeFilter, search]);

  const refreshThreads = useCallback(async () => {
    try {
      const url =
        staffRole === 'admin' && employeeFilter !== 'all'
          ? `${apiBasePath}?employeeId=${encodeURIComponent(employeeFilter)}`
          : apiBasePath;
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.threads)) {
        setThreads(data.threads);
      }
    } catch {
      // silent background refresh failure
    }
  }, [staffRole, employeeFilter, apiBasePath]);

  const shouldMarkRead = staffRole === 'employee';

  const loadThreadDetail = useCallback(
    async (threadId: string, silent = false) => {
      try {
        const res = await fetch(
          `${apiBasePath}/${threadId}?markRead=${shouldMarkRead ? '1' : '0'}`,
          {
            cache: 'no-store',
          }
        );
        const data = await res.json();
        if (!res.ok) {
          if (!silent) setError(data.error || 'Could not load conversation');
          return;
        }
        setActiveThread(data.thread);
        if (shouldMarkRead) {
          setThreads((prev) =>
            prev.map((t) =>
              t.id === threadId ? { ...t, unread_by_employee: 0 } : t
            )
          );
        }
      } catch {
        if (!silent) setError('Network error while loading conversation');
      }
    },
    [apiBasePath, shouldMarkRead]
  );

  useEffect(() => {
    if (!selectedThreadId) return;
    let cancelled = false;
    fetch(
      `${apiBasePath}/${selectedThreadId}?markRead=${shouldMarkRead ? '1' : '0'}`,
      {
        cache: 'no-store',
      }
    )
      .then(async (res) => {
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(data.error || 'Could not load conversation');
          return;
        }
        setActiveThread(data.thread);
        if (shouldMarkRead) {
          setThreads((prev) =>
            prev.map((t) =>
              t.id === selectedThreadId ? { ...t, unread_by_employee: 0 } : t
            )
          );
        }
      })
      .catch(() => {
        if (!cancelled) setError('Network error while loading conversation');
      });
    return () => {
      cancelled = true;
    };
  }, [selectedThreadId, apiBasePath]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      refreshThreads();
      if (selectedThreadId) {
        loadThreadDetail(selectedThreadId, true);
      }
    }, 3500);
    return () => clearInterval(timer);
  }, [refreshThreads, loadThreadDetail, selectedThreadId]);

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedThreadId || !replyText.trim() || sending) return;

    setError(null);
    setSending(true);
    try {
      const res = await fetch(
        `${apiBasePath}/${selectedThreadId}/messages`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: replyText.trim() }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not send reply');
        return;
      }
      setReplyText('');
      setActiveThread(data.thread);
      refreshThreads();
    } catch {
      setError('Network error while sending reply');
    } finally {
      setSending(false);
    }
  }

  async function handleStatusToggle() {
    if (!activeThread || updatingThread) return;
    const nextStatus = activeThread.status === 'open' ? 'resolved' : 'open';
    setUpdatingThread(true);
    setError(null);
    try {
      const res = await fetch(`${apiBasePath}/${activeThread.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not update status');
        return;
      }
      setActiveThread(data.thread);
      refreshThreads();
    } catch {
      setError('Network error while updating status');
    } finally {
      setUpdatingThread(false);
    }
  }

  async function handleReassign(newEmployeeId: string) {
    if (!activeThread || !newEmployeeId || updatingThread) return;
    setUpdatingThread(true);
    setError(null);
    try {
      const res = await fetch(`${apiBasePath}/${activeThread.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employee_id: newEmployeeId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not reassign employee');
        return;
      }
      setActiveThread(data.thread);
      refreshThreads();
    } catch {
      setError('Network error while reassigning employee');
    } finally {
      setUpdatingThread(false);
    }
  }

  const activeEmployees = employees.filter((e) => e.is_active);

  return (
    <div className="grid min-h-[600px] grid-cols-1 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs lg:grid-cols-12">
      {/* Left Sidebar: Customer Conversations */}
      <aside className="flex flex-col border-b border-stone-200 lg:col-span-4 lg:border-r lg:border-b-0">
        <div className="space-y-2.5 border-b border-stone-200 bg-stone-50/70 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-wide text-stone-600 uppercase">
              Customers ({filteredThreads.length})
            </span>
            <button
              type="button"
              onClick={() => {
                refreshThreads();
                if (selectedThreadId) loadThreadDetail(selectedThreadId, true);
              }}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-stone-600 hover:bg-stone-200/70"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer name or phone..."
              className="w-full rounded-lg border border-stone-300 bg-white py-1.5 pr-3 pl-9 text-sm focus:border-amber-600 focus:outline-none"
            />
          </div>

          {staffRole === 'admin' && employees.length > 0 && (
            <select
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-700 focus:border-amber-600 focus:outline-none"
            >
              <option value="all">All Employees</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.assigned_users_count} users)
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="max-h-[340px] flex-1 divide-y divide-stone-100 overflow-y-auto lg:max-h-[620px]">
          {filteredThreads.length === 0 ? (
            <div className="p-8 text-center text-xs text-stone-500">
              No customer inquiries found yet.
            </div>
          ) : (
            filteredThreads.map((t) => {
              const isSelected = t.id === selectedThreadId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedThreadId(t.id)}
                  className={`flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors ${
                    isSelected
                      ? 'bg-amber-50/90'
                      : 'hover:bg-stone-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-stone-900">
                        {t.customer.name}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 font-mono text-xs text-stone-500">
                        <Phone className="h-3 w-3" />
                        {t.customer.phone}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {t.unread_by_employee > 0 && (
                        <span className="rounded-full bg-amber-700 px-2 py-0.5 text-[11px] font-bold text-white">
                          {t.unread_by_employee}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          t.status === 'open'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-stone-100 text-stone-600'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                  </div>

                  <p className="line-clamp-1 text-xs text-stone-600">
                    {t.last_message_preview || 'New inquiry'}
                  </p>

                  <div className="flex items-center justify-between text-[11px] text-stone-400">
                    {staffRole === 'admin' && t.employee ? (
                      <span className="inline-flex items-center gap-1 text-amber-800">
                        <UserCheck className="h-3 w-3" />
                        {t.employee.name}
                      </span>
                    ) : (
                      <span />
                    )}
                    <span>{formatDisplayDateTime(t.last_message_at)}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Pane: Active Chat */}
      <section className="flex flex-col lg:col-span-8">
        {!selectedThreadId ? (
          <div className="flex flex-1 flex-col items-center justify-center p-10 text-center text-sm text-stone-500">
            <MessageSquare className="h-10 w-10 text-stone-300" />
            <p className="mt-3 font-medium text-stone-700">
              Select a customer conversation
            </p>
            <p className="mt-1 text-xs text-stone-500">
              Each customer stays assigned 1-to-1 with one shop representative.
            </p>
          </div>
        ) : !activeThread || activeThread.id !== selectedThreadId ? (
          <div className="flex flex-1 items-center justify-center p-10 text-sm text-stone-500">
            Loading conversation...
          </div>
        ) : activeThread ? (
          <>
            {/* Conversation Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-stone-50/70 px-5 py-3.5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-stone-900">
                    {activeThread.customer.name}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 font-mono text-xs text-stone-700 ring-1 ring-stone-200">
                    <Phone className="h-3 w-3 text-stone-400" />
                    {activeThread.customer.phone}
                  </span>
                </div>
                {staffRole === 'admin' && (
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-600">
                    <span>Assigned to:</span>
                    <select
                      value={activeThread.employee?.id ?? ''}
                      disabled={updatingThread || activeEmployees.length === 0}
                      onChange={(e) => handleReassign(e.target.value)}
                      className="rounded-md border border-stone-300 bg-white px-2 py-0.5 text-xs font-medium text-stone-800"
                    >
                      {activeThread.employee && !activeThread.employee.is_active && (
                        <option value={activeThread.employee.id}>
                          {activeThread.employee.name} (Deactivated)
                        </option>
                      )}
                      {activeEmployees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name} ({emp.assigned_users_count} users)
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {staffRole === 'admin' && (
                  <Link
                    href={`/shop/customers?search=${encodeURIComponent(activeThread.customer.phone)}`}
                    className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                  >
                    CRM Profile
                  </Link>
                )}
                <button
                  type="button"
                  disabled={updatingThread}
                  onClick={handleStatusToggle}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    activeThread.status === 'open'
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {activeThread.status === 'open' ? 'Mark Resolved' : 'Reopen'}
                </button>
              </div>
            </div>

            {/* Message History */}
            <div className="max-h-[460px] flex-1 space-y-3 overflow-y-auto bg-[#faf8f4]/60 p-5">
              {activeThread.messages.map((msg) => {
                const isCustomer = msg.sender_role === 'customer';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isCustomer ? 'items-start' : 'items-end'
                    }`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-2xs ${
                        isCustomer
                          ? 'border border-stone-200 bg-white text-stone-900'
                          : 'bg-amber-700 text-white'
                      }`}
                    >
                      {msg.catalog_item && (
                        <div
                          className={`mb-2 rounded-xl border p-2.5 text-xs ${
                            isCustomer
                              ? 'border-amber-200 bg-amber-50/70 text-stone-800'
                              : 'border-amber-500/40 bg-amber-800/60 text-amber-50'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 font-semibold">
                            <Gem className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {msg.catalog_item.name} ({msg.catalog_item.type})
                            </span>
                          </div>
                          <div className="mt-1 opacity-90">
                            {formatPurity(msg.catalog_item.purity)} ·{' '}
                            {formatTola(msg.catalog_item.gold_tola)} tola (
                            {tolaToGrams(msg.catalog_item.gold_tola)} g)
                          </div>
                        </div>
                      )}
                      <p className="whitespace-pre-wrap">{msg.body}</p>
                    </div>
                    <span className="mt-1 px-1 text-[11px] text-stone-400">
                      {isCustomer
                        ? activeThread.customer.name
                        : msg.sender_employee_name || 'Staff'}{' '}
                      · {formatDisplayDateTime(msg.created_at)}
                    </span>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {error && (
              <p className="mx-5 mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {error}
              </p>
            )}

            {/* Reply Composer */}
            <form
              onSubmit={handleSendReply}
              className="flex items-end gap-2 border-t border-stone-200 bg-white p-4"
            >
              <textarea
                rows={2}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendReply(e);
                  }
                }}
                placeholder={`Reply to ${activeThread.customer.name}...`}
                className="flex-1 resize-none rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:border-amber-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !replyText.trim()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-amber-700 px-4 text-sm font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {sending ? 'Sending...' : 'Send'}
              </button>
            </form>
          </>
        ) : null}
      </section>
    </div>
  );
}
