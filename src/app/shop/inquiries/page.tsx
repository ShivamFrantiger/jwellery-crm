import { Suspense } from 'react';
import { connection } from 'next/server';
import { ShopInquiriesConsole } from '@/components/ShopInquiriesConsole';
import { DatabaseBanner } from '@/components/StatusBadge';
import { listEmployees, listShopInquiryThreads } from '@/lib/queries';
import { safeQuery } from '@/lib/safe-query';
import { getAdminSession } from '@/lib/session';

async function InquiriesContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ employeeId?: string }>;
}) {
  await connection();
  const [resolved, session] = await Promise.all([
    searchParamsPromise,
    getAdminSession(),
  ]);
  if (!session) {
    return null;
  }

  const employeeIdParam = resolved.employeeId;

  const res = await safeQuery(async () => {
    const [threads, employees] = await Promise.all([
      listShopInquiryThreads(session, employeeIdParam),
      listEmployees(),
    ]);
    return { threads, employees };
  }, 'Unable to load customer inquiries.');

  if (!res.ok) {
    return <DatabaseBanner error={res.error} />;
  }

  return (
    <ShopInquiriesConsole
      key={employeeIdParam ?? 'all'}
      initialThreads={res.data.threads}
      employees={res.data.employees}
      staffRole="admin"
      initialEmployeeFilter={employeeIdParam}
    />
  );
}

export default function ShopInquiriesPage({
  searchParams,
}: {
  searchParams: Promise<{ employeeId?: string }>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Customer Inquiries
        </h1>
        <p className="mt-0.5 text-sm text-stone-600">
          Chat with assigned customers, see their name and mobile number, and
          answer catalog or custom jewelry questions.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-[520px] animate-pulse rounded-2xl border border-stone-200 bg-white" />
        }
      >
        <InquiriesContent searchParamsPromise={searchParams} />
      </Suspense>
    </div>
  );
}
