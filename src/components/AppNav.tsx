'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  Users,
} from 'lucide-react';

export const NAV_ITEMS = [
  { href: '/shop', label: 'Shop Desk', icon: LayoutDashboard },
  { href: '/shop/orders/new', label: 'New Order', icon: PlusCircle },
  { href: '/shop/orders', label: 'Orders & Makers', icon: ClipboardList },
  { href: '/shop/reports', label: 'Gold Demand', icon: BarChart3 },
  { href: '/shop/customers', label: 'Customers CRM', icon: Users },
] as const;

export function AppNav() {
  const pathname = usePathname();
  const router = useRouter();

  if (pathname === '/shop/login') {
    return null;
  }

  async function handleLogout() {
    await fetch('/shop/api/auth/logout', { method: 'POST' });
    router.push('/shop/login');
    router.refresh();
  }

  return (
    <nav className="flex flex-wrap items-center gap-1">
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
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              isActive
                ? 'bg-amber-700 text-white shadow-xs'
                : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{item.label}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={handleLogout}
        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900"
      >
        <LogOut className="h-4 w-4" />
        <span>Logout</span>
      </button>
    </nav>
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
