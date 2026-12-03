import Link from 'next/link';
import { Gem, Store, User, UserCheck } from 'lucide-react';
import { SHOP_CONFIG } from '@/lib/config';

export default function HomePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#faf8f4] px-4 text-stone-900">
      <div className="w-full max-w-2xl rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-700 text-amber-50 shadow-sm">
            <Gem className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-stone-900">
              {SHOP_CONFIG.shopName}
            </h1>
            <p className="text-xs text-stone-500">{SHOP_CONFIG.district}</p>
          </div>
        </div>

        <p className="mt-5 text-sm text-stone-600">
          Choose how you want to continue:
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Link
            href="/shop"
            className="flex flex-col items-center justify-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-5 py-6 text-center transition hover:border-amber-600 hover:bg-amber-50/60"
          >
            <Store className="h-6 w-6 text-amber-700" />
            <span className="text-sm font-semibold text-stone-900">Shop</span>
            <span className="text-xs text-stone-500">Owner &amp; Admin Desk</span>
          </Link>

          <Link
            href="/employee"
            className="flex flex-col items-center justify-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-5 py-6 text-center transition hover:border-amber-600 hover:bg-amber-50/60"
          >
            <UserCheck className="h-6 w-6 text-amber-700" />
            <span className="text-sm font-semibold text-stone-900">
              Employee
            </span>
            <span className="text-xs text-stone-500">Inquiry Desk</span>
          </Link>

          <Link
            href="/user"
            className="flex flex-col items-center justify-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-5 py-6 text-center transition hover:border-amber-600 hover:bg-amber-50/60"
          >
            <User className="h-6 w-6 text-amber-700" />
            <span className="text-sm font-semibold text-stone-900">User</span>
            <span className="text-xs text-stone-500">Client Portal</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
