import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { Gem } from 'lucide-react';
import { SHOP_CONFIG } from '@/lib/config';
import { getAdminSession } from '@/lib/session';
import { AppNav, AppNavFallback } from './AppNav';

async function AppNavWithSession() {
  await connection();
  const session = await getAdminSession();
  return <AppNav session={session} />;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#faf8f4] text-stone-900">
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/shop" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-700 text-amber-50 shadow-sm">
              <Gem className="h-5 w-5" />
            </span>
            <div>
              <div className="text-sm font-semibold tracking-tight text-stone-900">
                {SHOP_CONFIG.shopName}
              </div>
              <div className="text-xs text-stone-500">
                {SHOP_CONFIG.district}
              </div>
            </div>
          </Link>

          <Suspense fallback={<AppNavFallback />}>
            <AppNavWithSession />
          </Suspense>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 print:max-w-none print:p-0">
        {children}
      </main>
    </div>
  );
}
