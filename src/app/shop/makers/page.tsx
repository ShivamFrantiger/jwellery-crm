import { Suspense } from 'react';
import { connection } from 'next/server';
import { MakersManager } from '@/components/MakersManager';
import { DatabaseBanner } from '@/components/StatusBadge';
import { getTodayDateString, listMakersWithWorkload } from '@/lib/queries';
import { safeQuery } from '@/lib/safe-query';

async function MakersContent() {
  await connection();
  const today = getTodayDateString();
  const res = await safeQuery(
    () => listMakersWithWorkload(),
    'Unable to load makers.'
  );

  if (!res.ok) {
    return <DatabaseBanner error={res.error} />;
  }

  return <MakersManager makers={res.data} today={today} />;
}

export default function MakersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Makers &amp; Active Crafting
        </h1>
        <p className="mt-0.5 text-sm text-stone-600">
          Add and manage jewelry makers, and see which customer orders and
          jewelry pieces each maker is currently working on.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-72 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        }
      >
        <MakersContent />
      </Suspense>
    </div>
  );
}
