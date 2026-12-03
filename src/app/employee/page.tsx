import { Suspense } from 'react';
import { connection } from 'next/server';
import { ShopInquiriesConsole } from '@/components/ShopInquiriesConsole';
import { DatabaseBanner } from '@/components/StatusBadge';
import { listShopInquiryThreads } from '@/lib/queries';
import { safeQuery } from '@/lib/safe-query';
import { getEmployeeSession } from '@/lib/session';

async function EmployeeInquiriesContent() {
  await connection();
  const session = await getEmployeeSession();
  if (!session) return null;

  const res = await safeQuery(
    () => listShopInquiryThreads(session),
    'Unable to load your assigned inquiries.'
  );

  if (!res.ok) {
    return <DatabaseBanner error={res.error} />;
  }

  return (
    <ShopInquiriesConsole
      initialThreads={res.data}
      employees={[]}
      staffRole="employee"
      apiBasePath="/employee/api/inquiries"
    />
  );
}

export default function EmployeePortalPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          My Assigned Inquiries
        </h1>
        <p className="mt-0.5 text-sm text-stone-600">
          View customers assigned to you, see their name and mobile number, and
          chat directly about their jewelry inquiries.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-[520px] animate-pulse rounded-2xl border border-stone-200 bg-white" />
        }
      >
        <EmployeeInquiriesContent />
      </Suspense>
    </div>
  );
}
