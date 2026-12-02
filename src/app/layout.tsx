import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { SHOP_CONFIG } from '@/lib/config';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: `${SHOP_CONFIG.shopName} — Jewelry CRM & Automation`,
  description:
    'Daily gold rate pricing, custom maker order tracking, old-gold trade-in, billing, and customer phone ledger.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
      </body>
    </html>
  );
}
