import { Suspense } from 'react';
import { connection } from 'next/server';
import { CatalogueManager } from '@/components/CatalogueManager';
import { DatabaseBanner } from '@/components/StatusBadge';
import { getActiveConstants, listCatalogItems } from '@/lib/queries';
import { safeQuery } from '@/lib/safe-query';

async function CatalogueContent() {
  await connection();
  const res = await safeQuery(
    () => Promise.all([listCatalogItems(), getActiveConstants()]),
    'Unable to load catalogue items.'
  );

  if (!res.ok) {
    return <DatabaseBanner error={res.error} />;
  }

  const [items, activeConstant] = res.data;
  return (
    <CatalogueManager
      items={items}
      goldRatePerTola={activeConstant?.gold_rate_per_tola ?? 0}
      defaultMakingPerPiece={activeConstant?.making_charge_per_piece ?? 0}
      defaultMakingPerTola={activeConstant?.making_charge_per_tola ?? 0}
    />
  );
}

export default function ShopCataloguePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Jewelry Catalogue
        </h1>
        <p className="mt-0.5 text-sm text-stone-600">
          Create, edit, and manage pre-built jewelry items. Customers can pick
          these directly from the User Catalogue for instant ordering.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-72 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        }
      >
        <CatalogueContent />
      </Suspense>
    </div>
  );
}
