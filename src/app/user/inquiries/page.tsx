import { Suspense } from 'react';
import { connection } from 'next/server';
import { DatabaseBanner } from '@/components/StatusBadge';
import { UserInquiryChat } from '@/components/UserInquiryChat';
import { SHOP_CONFIG } from '@/lib/config';
import { getCatalogItemById, getUserInquiryThread } from '@/lib/queries';
import { safeQuery } from '@/lib/safe-query';
import { getCustomerSession } from '@/lib/session';

async function UserInquiriesContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ item?: string }>;
}) {
  await connection();
  const [resolved, session] = await Promise.all([
    searchParamsPromise,
    getCustomerSession(),
  ]);
  if (!session) return null;

  const itemId = resolved.item;

  const res = await safeQuery(async () => {
    const [thread, catalogItem] = await Promise.all([
      getUserInquiryThread(session.customerId, { markRead: true }),
      itemId ? getCatalogItemById(itemId) : Promise.resolve(null),
    ]);
    return { thread, catalogItem };
  }, 'Unable to load your inquiry messages.');

  if (!res.ok) {
    return <DatabaseBanner error={res.error} portal="user" />;
  }

  return (
    <UserInquiryChat
      shopName={SHOP_CONFIG.shopName}
      initialThread={res.data.thread}
      initialCatalogItem={res.data.catalogItem}
    />
  );
}

export default function UserInquiriesPage({
  searchParams,
}: {
  searchParams: Promise<{ item?: string }>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Inquiries &amp; Chat
        </h1>
        <p className="mt-0.5 text-sm text-stone-600">
          Message {SHOP_CONFIG.shopName} directly about any catalogue piece,
          pricing, or custom design.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-[460px] animate-pulse rounded-2xl border border-stone-200 bg-white" />
        }
      >
        <UserInquiriesContent searchParamsPromise={searchParams} />
      </Suspense>
    </div>
  );
}
