import Link from 'next/link';
import { ORDER_STATUS_META, type OrderStatus } from '@/lib/order-status';

export function StatusBadge({ status }: { status: OrderStatus }) {
  const meta = ORDER_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
    >
      {meta.label}
    </span>
  );
}

export function DatabaseBanner({
  error,
  portal = 'shop',
}: {
  error?: string;
  portal?: 'shop' | 'user';
}) {
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-950 shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold">
            MongoDB Atlas Connection Required
          </h2>
          <p className="mt-1 text-sm text-amber-900">
            {error ||
              'Set MONGODB_URI in your .env.local file to connect to MongoDB Atlas and activate live orders, daily gold rates, and reports.'}
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-amber-100/80 px-3 py-2 font-mono text-xs text-amber-950">
            MONGODB_URI=&quot;mongodb+srv://&lt;user&gt;:&lt;password&gt;@&lt;cluster&gt;.mongodb.net/jewelry_crm?retryWrites=true&amp;w=majority&quot;
          </pre>
        </div>
        {portal === 'shop' && (
          <Link
            href="/shop/orders/new"
            className="shrink-0 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
          >
            Preview Order Calculator
          </Link>
        )}
      </div>
    </div>
  );
}
