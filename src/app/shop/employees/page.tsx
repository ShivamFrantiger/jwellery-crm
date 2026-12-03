import { Suspense } from 'react';
import { connection } from 'next/server';
import { EmployeesManager } from '@/components/EmployeesManager';
import { DatabaseBanner } from '@/components/StatusBadge';
import { listEmployees } from '@/lib/queries';
import { safeQuery } from '@/lib/safe-query';

async function EmployeesContent() {
  await connection();
  const res = await safeQuery(
    () => listEmployees(),
    'Unable to load employees.'
  );

  if (!res.ok) {
    return <DatabaseBanner error={res.error} />;
  }

  return <EmployeesManager employees={res.data} />;
}

export default function EmployeesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Shop Employees
        </h1>
        <p className="mt-0.5 text-sm text-stone-600">
          Manage shop staff who respond to customer inquiries. New customers are
          evenly assigned and stay paired 1-to-1 with their representative.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-72 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        }
      >
        <EmployeesContent />
      </Suspense>
    </div>
  );
}
