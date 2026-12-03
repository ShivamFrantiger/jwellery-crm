'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Gem, Phone } from 'lucide-react';
import { SHOP_CONFIG } from '@/lib/config';

export default function EmployeeLoginPage() {
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/employee/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login failed');
        return;
      }
      window.location.assign('/employee');
    } catch {
      setError('Network error, please try again');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-700 text-amber-50">
            <Gem className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-semibold text-stone-900">
              {SHOP_CONFIG.shopName}
            </div>
            <div className="text-xs text-stone-500">Employee Portal</div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block">
            <span className="text-xs font-medium text-stone-700">
              Registered Mobile Number
            </span>
            <div className="relative mt-1">
              <Phone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="tel"
                required
                autoFocus
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 9841000010"
                className="w-full rounded-lg border border-stone-300 py-2 pr-3 pl-9 text-sm focus:border-amber-600 focus:outline-none"
              />
            </div>
            <p className="mt-1.5 text-[11px] text-stone-500">
              Sign in with the mobile number registered by the shop owner.
            </p>
          </label>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-amber-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Signing in...' : 'Continue to Inquiries'}
          </button>
        </form>

        <div className="mt-5 border-t border-stone-100 pt-4 text-center text-xs text-stone-500">
          <Link href="/" className="hover:text-stone-800 hover:underline">
            ← Back to portal selector
          </Link>
        </div>
      </div>
    </div>
  );
}
