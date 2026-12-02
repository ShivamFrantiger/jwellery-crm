import { SHOP_CONFIG } from './config';

export function formatDisplayDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: SHOP_CONFIG.timezone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDisplayDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: SHOP_CONFIG.timezone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SHOP_CONFIG.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return y && m && d ? `${y}-${m}-${d}` : '';
}

export type ReportDatePreset =
  | 'today'
  | 'yesterday'
  | 'week'
  | 'month'
  | 'all'
  | 'custom';

export interface ResolvedDateRange {
  preset: ReportDatePreset;
  from?: string;
  to?: string;
  label: string;
}

function addDaysToYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function getShopTodayYmd(now: Date = new Date()): string {
  return toDateInputValue(now.toISOString());
}

export function resolveReportDateRange(params: {
  preset?: string;
  from?: string;
  to?: string;
  todayYmd?: string;
}): ResolvedDateRange {
  const today = params.todayYmd ?? getShopTodayYmd();
  const rawPreset = params.preset?.toLowerCase();
  const customFrom = params.from?.trim() || undefined;
  const customTo = params.to?.trim() || undefined;

  if (rawPreset === 'yesterday') {
    const yest = addDaysToYmd(today, -1);
    return {
      preset: 'yesterday',
      from: yest,
      to: yest,
      label: `Yesterday (${formatDisplayDate(`${yest}T12:00:00Z`)})`,
    };
  }

  if (rawPreset === 'week') {
    const from = addDaysToYmd(today, -6);
    return {
      preset: 'week',
      from,
      to: today,
      label: `Last 7 Days (${formatDisplayDate(`${from}T12:00:00Z`)} – ${formatDisplayDate(`${today}T12:00:00Z`)})`,
    };
  }

  if (rawPreset === 'month') {
    const from = addDaysToYmd(today, -29);
    return {
      preset: 'month',
      from,
      to: today,
      label: `Last 30 Days (${formatDisplayDate(`${from}T12:00:00Z`)} – ${formatDisplayDate(`${today}T12:00:00Z`)})`,
    };
  }

  if (rawPreset === 'all') {
    return {
      preset: 'all',
      from: undefined,
      to: undefined,
      label: 'All Time (Total)',
    };
  }

  if (rawPreset === 'custom' || (rawPreset !== 'today' && (customFrom || customTo))) {
    const from = customFrom;
    const to = customTo;
    const label =
      from && to
        ? from === to
          ? formatDisplayDate(`${from}T12:00:00Z`)
          : `${formatDisplayDate(`${from}T12:00:00Z`)} – ${formatDisplayDate(`${to}T12:00:00Z`)}`
        : from
          ? `From ${formatDisplayDate(`${from}T12:00:00Z`)}`
          : to
            ? `Until ${formatDisplayDate(`${to}T12:00:00Z`)}`
            : 'All Time (Total)';
    return {
      preset: 'custom',
      from,
      to,
      label,
    };
  }

  return {
    preset: 'today',
    from: today,
    to: today,
    label: `Today (${formatDisplayDate(`${today}T12:00:00Z`)})`,
  };
}
