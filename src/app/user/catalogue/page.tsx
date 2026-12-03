import { Suspense } from 'react';
import { connection } from 'next/server';
import { DatabaseBanner } from '@/components/StatusBadge';
import { UserCatalogueBrowser } from '@/components/UserCatalogueBrowser';
import { getActiveConstants, listCatalogItems } from '@/lib/queries';
import { safeQuery } from '@/lib/safe-query';

async function UserCatalogueContent() {
  await connection();
  const res = await safeQuery(
    () => Promise.all([listCatalogItems(), getActiveConstants()]),
    'Unable to load the jewelry catalogue.'
  );

  if (!res.ok) {
    return <DatabaseBanner error={res.error} portal="user" />;
  }

  const [items, activeConstant] = res.data;
  return (
    <UserCatalogueBrowser
      items={items}
      goldRatePerTola={activeConstant?.gold_rate_per_tola ?? 0}
    />
  );
}

export default function UserCataloguePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Jewelry Catalogue
        </h1>
        <p className="mt-0.5 text-sm text-stone-600">
          Choose from our pre-built jewelry pieces and place your order
          directly—no manual weight or purity entry needed.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-72 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        }
      >
        <UserCatalogueContent />
      </Suspense>
    </div>
  );
}
