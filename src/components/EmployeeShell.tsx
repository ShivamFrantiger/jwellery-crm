'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Gem, LogOut, MessageSquare } from 'lucide-react';
import { SHOP_CONFIG } from '@/lib/config';

interface EmployeeShellProps {
  identitySlot: React.ReactNode;
  children: React.ReactNode;
}

function EmployeeHeaderActions({
  identitySlot,
}: {
  identitySlot: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();

  if (pathname === '/employee/login') {
    return null;
  }

  async function handleLogout() {
    await fetch('/employee/api/auth/logout', { method: 'POST' });
    router.push('/employee/login');
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
      <nav className="flex items-center gap-1">
        <Link
          href="/employee"
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors ${
            pathname === '/employee'
              ? 'bg-amber-700 text-white shadow-xs'
              : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
          }`}
        >
          <MessageSquare className="h-4 w-4" />
          <span>My Inquiries</span>
        </Link>
      </nav>
      {identitySlot}
      <button
        type="button"
        onClick={handleLogout}
        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900 sm:px-3"
      >
        <LogOut className="h-4 w-4" />
        <span className="hidden sm:inline">Logout</span>
      </button>
    </div>
  );
}

export function EmployeeShell({
  identitySlot,
  children,
}: EmployeeShellProps) {
  return (
    <div className="min-h-screen bg-[#faf8f4] text-stone-900">
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/employee" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-700 text-amber-50 shadow-sm">
              <Gem className="h-5 w-5" />
            </span>
            <div>
              <div className="text-sm font-semibold tracking-tight text-stone-900">
                {SHOP_CONFIG.shopName}
              </div>
              <div className="text-xs text-stone-500">Employee Portal</div>
            </div>
          </Link>

          <Suspense fallback={null}>
            <EmployeeHeaderActions identitySlot={identitySlot} />
          </Suspense>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  );
}
