'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Gem, Phone, UserPlus } from 'lucide-react';
import { SHOP_CONFIG } from '@/lib/config';

export default function PortalLoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [mode, setMode] = useState<'phone' | 'signup'>('phone');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePhoneSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setChecking(true);

    try {
      const checkRes = await fetch('/user/api/auth/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const checkData = await checkRes.json();
      if (!checkRes.ok) {
        setError(checkData.error || 'Could not verify phone number');
        return;
      }

      if (checkData.exists) {
        const loginRes = await fetch('/user/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone }),
        });
        const loginData = await loginRes.json();
        if (!loginRes.ok) {
          setError(loginData.error || 'Login failed');
          return;
        }
        router.push('/user');
        router.refresh();
        return;
      }

      setMode('signup');
    } catch {
      setError('Network error, please try again');
    } finally {
      setChecking(false);
    }
  }

  async function handleSignupSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setChecking(true);

    try {
      const res = await fetch('/user/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, name }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Signup failed');
        return;
      }
      router.push('/user');
      router.refresh();
    } catch {
      setError('Network error, please try again');
    } finally {
      setChecking(false);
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
            <div className="text-xs text-stone-500">Client Portal</div>
          </div>
        </div>

        {mode === 'phone' ? (
          <form onSubmit={handlePhoneSubmit} className="mt-6 space-y-4">
            <label className="block">
              <span className="text-xs font-medium text-stone-700">
                Phone Number
              </span>
              <div className="relative mt-1">
                <Phone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="tel"
                  required
                  autoFocus
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 9841000001"
                  className="w-full rounded-lg border border-stone-300 py-2 pr-3 pl-9 text-sm focus:border-amber-600 focus:outline-none"
                />
              </div>
            </label>

            {error && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={checking}
              className="w-full rounded-lg bg-amber-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {checking ? 'Checking...' : 'Continue'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSignupSubmit} className="mt-6 space-y-4">
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900">
              <UserPlus className="h-3.5 w-3.5" />
              New here — tell us your name to finish signing up.
            </div>

            <label className="block">
              <span className="text-xs font-medium text-stone-700">
                Phone Number
              </span>
              <input
                type="tel"
                disabled
                value={phone}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-sm text-stone-500"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-stone-700">
                Your Full Name
              </span>
              <input
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sita Sharma"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
              />
            </label>

            {error && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {error}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode('phone')}
                className="rounded-lg border border-stone-300 px-4 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-50"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={checking}
                className="flex-1 rounded-lg bg-amber-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {checking ? 'Creating account...' : 'Sign Up & Continue'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
