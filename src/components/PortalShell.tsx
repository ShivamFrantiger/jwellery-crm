'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BookOpen, ClipboardList, Gem, LogOut, PlusCircle } from 'lucide-react';
import { SHOP_CONFIG } from '@/lib/config';
import { UserInquiryWidget } from './UserInquiryWidget';

interface PortalShellProps {
  identitySlot: React.ReactNode;
  children: React.ReactNode;
}

function PortalHeaderActions({ identitySlot }: { identitySlot: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isLoginPage = pathname === '/user/login';

  if (isLoginPage) {
    return null;
  }

  async function handleLogout() {
    await fetch('/user/api/auth/logout', { method: 'POST' });
    router.push('/user/login');
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
      <nav className="flex items-center gap-1">
        <Link
          href="/user"
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors ${
            pathname === '/user' || (pathname.startsWith('/user/orders') && pathname !== '/user/orders/new')
              ? 'bg-amber-700 text-white shadow-xs'
              : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
          }`}
        >
          <ClipboardList className="h-4 w-4" />
          <span className="hidden sm:inline">My Orders</span>
        </Link>
        <Link
          href="/user/catalogue"
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors ${
            pathname.startsWith('/user/catalogue')
              ? 'bg-amber-700 text-white shadow-xs'
              : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span>Catalogue</span>
        </Link>
        <Link
          href="/user/orders/new"
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors ${
            pathname === '/user/orders/new'
              ? 'bg-amber-700 text-white shadow-xs'
              : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
          }`}
        >
          <PlusCircle className="h-4 w-4" />
          <span className="hidden sm:inline">Custom Order</span>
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

export function PortalShell({ identitySlot, children }: PortalShellProps) {
  return (
    <div className="min-h-screen bg-[#faf8f4] text-stone-900">
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/user" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-700 text-amber-50 shadow-sm">
              <Gem className="h-5 w-5" />
            </span>
            <div>
              <div className="text-sm font-semibold tracking-tight text-stone-900">
                {SHOP_CONFIG.shopName}
              </div>
              <div className="text-xs text-stone-500">Client Portal</div>
            </div>
          </Link>

          <Suspense fallback={null}>
            <PortalHeaderActions identitySlot={identitySlot} />
          </Suspense>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
        {children}
      </main>

      <Suspense fallback={null}>
        <PortalWidgetSlot />
      </Suspense>
    </div>
  );
}

function PortalWidgetSlot() {
  const pathname = usePathname();
  if (pathname === '/user/login') return null;
  return <UserInquiryWidget shopName={SHOP_CONFIG.shopName} />;
}
