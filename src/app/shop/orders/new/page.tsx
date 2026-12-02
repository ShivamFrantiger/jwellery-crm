import { Suspense } from 'react';
import { connection } from 'next/server';
import { OrderBuilderForm } from '@/components/OrderBuilderForm';
import { DatabaseBanner } from '@/components/StatusBadge';
import { getActiveConstants, listMakers } from '@/lib/queries';
import { safeQuery } from '@/lib/safe-query';

async function NewOrderContent() {
  await connection();
  const res = await safeQuery(
    () => Promise.all([getActiveConstants(), listMakers()]),
    'Unable to fetch daily rates from MongoDB Atlas.'
  );

  if (!res.ok) {
    return (
      <div className="space-y-6">
        <DatabaseBanner error={res.error} />
        <OrderBuilderForm
          activeConstant={null}
          makers={[]}
          dbConfigured={false}
        />
      </div>
    );
  }

  const [activeConstant, makers] = res.data;
  return (
    <OrderBuilderForm
      activeConstant={activeConstant}
      makers={makers}
      dbConfigured={true}
    />
  );
}

export default function NewOrderPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Create Customer Jewelry Order
        </h1>
        <p className="mt-0.5 text-sm text-stone-600">
          Snapshotted daily gold rate, custom item making charges, old-gold
          trade-in valuation, and maker turnaround.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-96 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        }
      >
        <NewOrderContent />
      </Suspense>
    </div>
  );
}
