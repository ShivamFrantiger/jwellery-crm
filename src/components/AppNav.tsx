'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  ClipboardList,
  Hammer,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Users,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { href: '/shop', label: 'Shop Desk', icon: LayoutDashboard },
  { href: '/shop/orders/new', label: 'New Order', icon: PlusCircle },
  { href: '/shop/orders', label: 'Orders', icon: ClipboardList },
  { href: '/shop/makers', label: 'Makers', icon: Hammer },
  { href: '/shop/reports', label: 'Reports', icon: BarChart3 },
  { href: '/shop/customers', label: 'Customers CRM', icon: Users },
] as const;

export function AppNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (pathname === '/shop/login') {
    return null;
  }

  async function handleLogout() {
    setMobileOpen(false);
    await fetch('/shop/api/auth/logout', { method: 'POST' });
    router.push('/shop/login');
    router.refresh();
  }

  function renderNavLinks(isMobile = false) {
    return (
      <>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === '/shop'
              ? pathname === '/shop'
              : item.href === '/shop/orders'
                ? pathname === '/shop/orders' ||
                  (pathname.startsWith('/shop/orders/') && pathname !== '/shop/orders/new')
                : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => isMobile && setMobileOpen(false)}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors md:gap-1.5 md:py-1.5 ${
                isMobile ? 'w-full' : ''
              } ${
                isActive
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={handleLogout}
          className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900 md:gap-1.5 md:py-1.5 ${
            isMobile ? 'w-full' : ''
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen((prev) => !prev)}
        aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={mobileOpen}
        className="inline-flex items-center justify-center rounded-lg border border-stone-200 p-2 text-stone-700 hover:bg-stone-100 md:hidden"
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      <nav className="hidden items-center gap-1 md:flex">
        {renderNavLinks(false)}
      </nav>

      {mobileOpen && (
        <nav className="flex w-full flex-col gap-1 border-t border-stone-200 pt-3 md:hidden">
          {renderNavLinks(true)}
        </nav>
      )}
    </>
  );
}

export function AppNavFallback() {
  return (
    <nav className="flex flex-wrap items-center gap-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900"
          >
            <Icon className="h-4 w-4" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
