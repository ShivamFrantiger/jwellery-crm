'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Gem, MessageSquare, Send, Store, X } from 'lucide-react';
import { formatDisplayDateTime } from '@/lib/date';
import { formatPurity, formatTola, tolaToGrams } from '@/lib/pricing';
import type { CatalogItemDTO, UserInquiryThreadDTO } from '@/lib/types';

export const OPEN_USER_INQUIRY_EVENT = 'open-user-inquiry';

export function openUserInquiryWithItem(item: CatalogItemDTO) {
  window.dispatchEvent(
    new CustomEvent<CatalogItemDTO>(OPEN_USER_INQUIRY_EVENT, { detail: item })
  );
}

export function UserInquiryWidget({ shopName }: { shopName: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [thread, setThread] = useState<UserInquiryThreadDTO | null>(null);
  const [attachedItem, setAttachedItem] = useState<CatalogItemDTO | null>(null);
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noStaffAvailable, setNoStaffAvailable] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const fetchThread = useCallback(async (markRead: boolean) => {
    try {
      const res = await fetch(
        `/user/api/inquiries?markRead=${markRead ? '1' : '0'}`,
        { cache: 'no-store' }
      );
      if (!res.ok) return;
      const data = await res.json();
      if (data.thread) {
        setThread(data.thread);
      }
    } catch {
      // silent background refresh failure
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/user/api/inquiries?markRead=0', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.thread) {
          setThread(data.thread);
        }
      })
      .catch(() => {
        // silent initial fetch failure
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const intervalMs = isOpen ? 2000 : 3000;
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      fetchThread(isOpen);
    }, intervalMs);

    function handleVisibilityOrFocus() {
      if (document.visibilityState === 'visible') {
        fetchThread(isOpen);
      }
    }

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [fetchThread, isOpen]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, thread?.messages.length]);

  useEffect(() => {
    function handleOpenWithItem(event: Event) {
      const customEvent = event as CustomEvent<CatalogItemDTO>;
      const item = customEvent.detail;
      setIsOpen(true);
      fetchThread(true);
      if (item) {
        setAttachedItem(item);
        setMessageText(
          `Hi, I would like to inquire about "${item.name}".`
        );
      }
    }

    window.addEventListener(OPEN_USER_INQUIRY_EVENT, handleOpenWithItem);
    return () => {
      window.removeEventListener(OPEN_USER_INQUIRY_EVENT, handleOpenWithItem);
    };
  }, [fetchThread]);

  function handleToggle() {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen) {
      fetchThread(true);
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = messageText.trim();
    if (!trimmed || sending) return;

    setError(null);
    setNoStaffAvailable(false);
    setSending(true);

    try {
      const res = await fetch('/user/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: trimmed,
          catalog_item_id: attachedItem?.id ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === 'NO_EMPLOYEES_AVAILABLE') {
          setNoStaffAvailable(true);
        }
        setError(data.error || 'Could not send inquiry');
        return;
      }

      setThread(data.thread);
      setMessageText('');
      setAttachedItem(null);
    } catch {
      setError('Network error while sending message');
    } finally {
      setSending(false);
    }
  }

  const unreadCount = thread?.unread_count ?? 0;

  return (
    <div className="fixed right-4 bottom-4 z-50 sm:right-6 sm:bottom-6">
      {/* Chatbot Popup */}
      {isOpen && (
        <div className="mb-3 flex h-[480px] w-[calc(100vw-2rem)] max-w-[380px] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-amber-800/20 bg-amber-700 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
                <Store className="h-4 w-4" />
              </span>
              <div>
                <div className="text-sm font-semibold leading-tight">
                  {shopName}
                </div>
                <div className="text-[11px] text-amber-100">
                  Inquiry Concierge
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded-lg p-1.5 text-amber-100 hover:bg-white/15 hover:text-white"
              aria-label="Close inquiry chat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-[#faf8f4] p-4">
            {!thread || thread.messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-3 text-center">
                <span className="rounded-full border border-stone-200 bg-white/90 px-3.5 py-1.5 text-[11px] font-medium text-stone-600 shadow-2xs">
                  Send your query here — our shop executives will help resolve it.
                </span>
              </div>
            ) : (
              <>
                {thread.messages.map((msg) => {
                  const isCustomer = msg.sender_role === 'customer';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        isCustomer ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-2xs ${
                          isCustomer
                            ? 'bg-amber-700 text-white'
                            : 'border border-stone-200 bg-white text-stone-900'
                        }`}
                      >
                        {msg.catalog_item && (
                          <div
                            className={`mb-1.5 rounded-xl border p-2 text-[11px] ${
                              isCustomer
                                ? 'border-amber-500/40 bg-amber-800/60 text-amber-50'
                                : 'border-amber-200 bg-amber-50/80 text-stone-800'
                            }`}
                          >
                            <div className="flex items-center gap-1 font-semibold">
                              <Gem className="h-3 w-3 shrink-0" />
                              <span>
                                {msg.catalog_item.name} ({msg.catalog_item.type})
                              </span>
                            </div>
                            <div className="mt-0.5 opacity-90">
                              {formatPurity(msg.catalog_item.purity)} ·{' '}
                              {formatTola(msg.catalog_item.gold_tola)} tola (
                              {tolaToGrams(msg.catalog_item.gold_tola)} g)
                            </div>
                          </div>
                        )}
                        <p className="whitespace-pre-wrap">{msg.body}</p>
                      </div>
                      <span className="mt-1 px-1 text-[10px] text-stone-400">
                        {isCustomer ? 'You' : shopName} ·{' '}
                        {formatDisplayDateTime(msg.created_at)}
                      </span>
                    </div>
                  );
                })}
                {thread.messages[thread.messages.length - 1]?.sender_role ===
                  'customer' && (
                  <div className="flex justify-center pt-1">
                    <span className="rounded-full border border-stone-200 bg-white/90 px-3 py-1 text-[11px] text-stone-500">
                      Please wait — our executive will respond as soon as possible.
                    </span>
                  </div>
                )}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Attached Catalog Item */}
          {attachedItem && (
            <div className="mx-3 mt-2 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-950">
              <div className="flex min-w-0 items-center gap-1.5">
                <Gem className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                <span className="truncate font-semibold">
                  {attachedItem.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAttachedItem(null)}
                className="rounded p-0.5 text-amber-800 hover:bg-amber-100"
                aria-label="Remove attached item"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          {error && (
            <div className="mx-3 mt-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800">
              <p>{error}</p>
              {noStaffAvailable && (
                <Link
                  href="/user/orders/new"
                  onClick={() => setIsOpen(false)}
                  className="mt-1 inline-block font-semibold text-amber-900 underline"
                >
                  Place a custom order instead →
                </Link>
              )}
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={handleSend}
            className="flex items-end gap-2 border-t border-stone-200 bg-white p-3"
          >
            <textarea
              rows={1}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend(e);
                }
              }}
              placeholder="Type your message..."
              className="max-h-24 flex-1 resize-none rounded-xl border border-stone-300 px-3 py-2 text-xs focus:border-amber-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !messageText.trim()}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-700 text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
              aria-label="Send message"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Bottom-Right Message Button */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleToggle}
          aria-label={isOpen ? 'Close shop chat' : 'Open shop chat'}
          className="relative inline-flex h-13 w-13 items-center justify-center rounded-full bg-amber-700 text-white shadow-lg transition hover:scale-105 hover:bg-amber-800 active:scale-95"
        >
          {isOpen ? (
            <X className="h-6 w-6" />
          ) : (
            <MessageSquare className="h-6 w-6" />
          )}
          {!isOpen && unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white ring-2 ring-white">
              {unreadCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
