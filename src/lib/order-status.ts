export const ORDER_STATUSES = [
  'quote_requested',
  'pending',
  'with_maker',
  'ready',
  'delivered',
  'cancelled',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; description: string; badgeClass: string }
> = {
  quote_requested: {
    label: 'Awaiting Shop Review',
    description: 'Customer-submitted request; shop must set pricing and confirm',
    badgeClass: 'bg-violet-100 text-violet-800 border-violet-200',
  },
  pending: {
    label: 'Pending Maker',
    description: 'Order recorded; awaiting handover to maker',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  with_maker: {
    label: 'With Maker',
    description: 'In crafting with maker',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  ready: {
    label: 'Ready for Pickup',
    description: 'Returned by maker; ready for customer',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  delivered: {
    label: 'Delivered',
    description: 'Completed and handed to customer',
    badgeClass: 'bg-stone-200 text-stone-800 border-stone-300',
  },
  cancelled: {
    label: 'Cancelled',
    description: 'Excluded from gold demand & revenue totals',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
  },
};
