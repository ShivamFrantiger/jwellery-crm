'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, X } from 'lucide-react';
import { formatDisplayDate } from '@/lib/date';
import { formatCurrency, formatTola } from '@/lib/pricing';

export interface CustomerDirectoryItem {
  id: string;
  name: string;
  phone: string;
  total_orders: number;
  total_gold_ordered_tola: number;
  total_old_gold_given_tola: number;
  total_order_value: number;
  total_remaining_balance: number;
  last_order_date: string | null;
}

export function CustomersDirectory({
  customers,
  initialSearch = '',
}: {
  customers: CustomerDirectoryItem[];
  initialSearch?: string;
}) {
  const [query, setQuery] = useState(initialSearch);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }, [customers, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by customer name or phone number..."
            className="w-full rounded-lg border border-stone-300 py-2 pr-8 pl-9 text-sm focus:border-amber-600 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-stone-400 hover:text-stone-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <span className="text-xs text-stone-500">
          Showing {filtered.length} of {customers.length} customer(s)
        </span>
      </div>

      <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-stone-500">
            {customers.length === 0
              ? 'No customers found. Customers are registered automatically when an order is placed.'
              : `No customers match "${query.trim()}".`}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50/80 text-xs text-stone-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Orders</th>
                  <th className="px-4 py-3 font-medium">Gold Bought</th>
                  <th className="px-4 py-3 font-medium">Old Gold Given</th>
                  <th className="px-4 py-3 font-medium">Total Spent</th>
                  <th className="px-4 py-3 font-medium">Pending Due</th>
                  <th className="px-4 py-3 font-medium">Last Order</th>
                  <th className="px-4 py-3 font-medium text-right">
                    Transactions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filtered.map((customer) => {
                  const detailHref = `/shop/customers?phone=${encodeURIComponent(customer.phone)}${query.trim() ? `&search=${encodeURIComponent(query.trim())}` : ''}`;
                  return (
                    <tr key={customer.id} className="hover:bg-stone-50/70">
                      <td className="px-4 py-3 font-medium text-stone-900">
                        <Link
                          href={detailHref}
                          className="hover:text-amber-800 hover:underline"
                        >
                          {customer.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-stone-700">
                        <Link
                          href={detailHref}
                          className="hover:text-amber-800 hover:underline"
                        >
                          {customer.phone}
                        </Link>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-stone-700">
                        {customer.total_orders}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-stone-700">
                        {formatTola(customer.total_gold_ordered_tola)} tola
                      </td>
                      <td className="px-4 py-3 tabular-nums text-emerald-700">
                        {formatTola(customer.total_old_gold_given_tola)} tola
                      </td>
                      <td className="px-4 py-3 tabular-nums font-medium text-stone-900">
                        {formatCurrency(customer.total_order_value)}
                      </td>
                      <td className="px-4 py-3 tabular-nums font-medium text-amber-900">
                        {formatCurrency(customer.total_remaining_balance)}
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-600">
                        {formatDisplayDate(customer.last_order_date)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={detailHref}
                          className="inline-flex rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-medium text-stone-800 hover:bg-stone-100"
                        >
                          View Transactions
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
