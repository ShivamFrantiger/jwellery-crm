'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Gem, MessageSquare, Send, Store, X } from 'lucide-react';
import { formatDisplayDateTime } from '@/lib/date';
import { formatPurity, formatTola, tolaToGrams } from '@/lib/pricing';
import type { CatalogItemDTO, UserInquiryThreadDTO } from '@/lib/types';

export function UserInquiryChat({
  shopName,
  initialThread,
  initialCatalogItem,
}: {
  shopName: string;
  initialThread: UserInquiryThreadDTO | null;
  initialCatalogItem: CatalogItemDTO | null;
}) {
  const [thread, setThread] = useState<UserInquiryThreadDTO | null>(
    initialThread
  );
  const [attachedItem, setAttachedItem] = useState<CatalogItemDTO | null>(
    initialCatalogItem
  );
  const [messageText, setMessageText] = useState(
    initialCatalogItem
      ? `Hi, I would like to inquire about "${initialCatalogItem.name}".`
      : ''
  );
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noStaffAvailable, setNoStaffAvailable] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const refreshThread = useCallback(async () => {
    try {
      const res = await fetch('/user/api/inquiries?markRead=1', {
        cache: 'no-store',
      });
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
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread?.messages.length]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      refreshThread();
    }, 3500);
    return () => clearInterval(timer);
  }, [refreshThread]);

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

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
      {/* Unified Shop Header (never exposes individual employee details) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-stone-50/80 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-700 text-amber-50">
            <Store className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-stone-900">{shopName}</h2>
            <p className="text-xs text-stone-500">
              Shop Inquiry Concierge · Direct Store Messaging
            </p>
          </div>
        </div>

        <Link
          href="/user/catalogue"
          className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
        >
          Browse Catalogue
        </Link>
      </div>

      {/* Messages Area */}
      <div className="min-h-[360px] max-h-[480px] space-y-3 overflow-y-auto bg-[#faf8f4]/60 p-5">
        {!thread || thread.messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <MessageSquare className="h-10 w-10 text-stone-300" />
            <p className="mt-3 text-sm font-medium text-stone-800">
              Start a conversation with {shopName}
            </p>
            <p className="mt-1 max-w-md text-xs text-stone-500">
              Ask about jewelry designs, gold purity, custom sizing, making
              charges, or any item from our catalogue.
            </p>
          </div>
        ) : (
          thread.messages.map((msg) => {
            const isCustomer = msg.sender_role === 'customer';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  isCustomer ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-2xs ${
                    isCustomer
                      ? 'bg-amber-700 text-white'
                      : 'border border-stone-200 bg-white text-stone-900'
                  }`}
                >
                  {msg.catalog_item && (
                    <div
                      className={`mb-2 rounded-xl border p-2.5 text-xs ${
                        isCustomer
                          ? 'border-amber-500/40 bg-amber-800/60 text-amber-50'
                          : 'border-amber-200 bg-amber-50/70 text-stone-800'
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
                  {isCustomer ? 'You' : shopName} ·{' '}
                  {formatDisplayDateTime(msg.created_at)}
                </span>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Attached Catalog Item Preview */}
      {attachedItem && (
        <div className="mx-4 mt-3 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
          <div className="flex items-center gap-2">
            <Gem className="h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <span className="font-semibold">{attachedItem.name}</span>{' '}
              <span className="text-amber-800">
                ({attachedItem.type} · {formatPurity(attachedItem.purity)} ·{' '}
                {formatTola(attachedItem.gold_tola)} tola)
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAttachedItem(null)}
            className="rounded-md p-1 text-amber-800 hover:bg-amber-100"
            aria-label="Remove attached item"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="mx-4 mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          <p>{error}</p>
          {noStaffAvailable && (
            <Link
              href="/user/orders/new"
              className="mt-1.5 inline-block font-semibold text-amber-900 underline"
            >
              Request a custom order directly →
            </Link>
          )}
        </div>
      )}

      {/* Message Composer */}
      <form
        onSubmit={handleSend}
        className="flex items-end gap-2 border-t border-stone-200 bg-white p-4"
      >
        <textarea
          rows={2}
          value={messageText}
          onChange={(e) => setMessageText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend(e);
            }
          }}
          placeholder={`Write a message to ${shopName}...`}
          className="flex-1 resize-none rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:border-amber-600 focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !messageText.trim()}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-amber-700 px-4 text-sm font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          {sending ? 'Sending...' : 'Send'}
        </button>
      </form>
    </div>
  );
}
