import { Suspense } from 'react';
import { connection } from 'next/server';
import { DatabaseBanner } from '@/components/StatusBadge';
import { ReportsDashboard } from '@/components/reports/ReportsDashboard';
import { resolveReportDateRange } from '@/lib/date';
import { getShopReportsData } from '@/lib/queries';
import { safeQuery } from '@/lib/safe-query';
import type { ReportTab } from '@/lib/types';

function parseTab(raw?: string): ReportTab {
  if (raw === 'gold' || raw === 'money') return raw;
  return 'total';
}

async function ReportsContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{
    tab?: string;
    preset?: string;
    from?: string;
    to?: string;
  }>;
}) {
  await connection();
  const params = await searchParamsPromise;
  const activeTab = parseTab(params.tab);
  const resolvedRange = resolveReportDateRange({
    preset: params.preset,
    from: params.from,
    to: params.to,
  });

  const res = await safeQuery(
    () =>
      getShopReportsData({
        from: resolvedRange.from,
        to: resolvedRange.to,
      }),
    'Unable to generate reports.'
  );

  if (!res.ok) {
    return <DatabaseBanner error={res.error} />;
  }

  return (
    <ReportsDashboard
      activeTab={activeTab}
      resolvedRange={resolvedRange}
      data={res.data}
    />
  );
}

export default function ReportsPage(props: PageProps<'/shop/reports'>) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Shop Reports &amp; Analytics
        </h1>
        <p className="mt-0.5 text-sm text-stone-600">
          View complete business performance, gold demand, and pending dues —
          and export any range as CSV, Excel, or PDF.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-96 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        }
      >
        <ReportsContent searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
