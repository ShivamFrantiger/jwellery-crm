import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveReportDateRange } from './date';
import { buildCsvReport, sanitizeCsvCell } from './report-export';
import type { FullShopReportResponse } from './types';

test('resolveReportDateRange defaults to today', () => {
  const res = resolveReportDateRange({ todayYmd: '2026-12-02' });
  assert.equal(res.preset, 'today');
  assert.equal(res.from, '2026-12-02');
  assert.equal(res.to, '2026-12-02');
});

test('resolveReportDateRange handles yesterday, week, month, all, custom', () => {
  const yest = resolveReportDateRange({ preset: 'yesterday', todayYmd: '2026-12-02' });
  assert.equal(yest.from, '2026-12-01');
  assert.equal(yest.to, '2026-12-01');

  const week = resolveReportDateRange({ preset: 'week', todayYmd: '2026-12-02' });
  assert.equal(week.from, '2026-11-26');
  assert.equal(week.to, '2026-12-02');

  const month = resolveReportDateRange({ preset: 'month', todayYmd: '2026-12-02' });
  assert.equal(month.from, '2026-11-03');
  assert.equal(month.to, '2026-12-02');

  const all = resolveReportDateRange({ preset: 'all', todayYmd: '2026-12-02' });
  assert.equal(all.from, undefined);
  assert.equal(all.to, undefined);

  const custom = resolveReportDateRange({
    preset: 'custom',
    from: '2026-11-01',
    to: '2026-11-15',
  });
  assert.equal(custom.from, '2026-11-01');
  assert.equal(custom.to, '2026-11-15');
});

test('sanitizeCsvCell prevents formula injection and escapes quotes', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(sanitizeCsvCell('Hello, "World"'), '"Hello, ""World"""');
});

test('buildCsvReport generates BOM-prefixed CSV for each report type', () => {
  const mockData: FullShopReportResponse = {
    from: '2026-12-02',
    to: '2026-12-02',
    summary: {
      total_orders: 1,
      total_pieces: 2,
      total_gold_ordered_tola: 3.5,
      total_old_gold_given_tola: 1.0,
      net_gold_needed_tola: 2.5,
      total_gold_price: 500000,
      total_making_charge: 20000,
      total_order_value: 520000,
      total_advance_paid: 200000,
      total_old_gold_credit: 100000,
      total_settled: 300000,
      total_remaining_balance: 220000,
      collection_rate_pct: 57.7,
      unpaid_orders_count: 1,
      avg_order_value: 520000,
      old_gold_entries_count: 1,
      avg_old_gold_depreciation_pct: 15,
      quote_requests_count: 0,
      cancelled_orders_count: 0,
    },
    days: [
      {
        date: '2026-12-02',
        order_count: 1,
        total_pieces: 2,
        requested_gold_tola: 3.5,
        old_gold_received_tola: 1.0,
        net_gold_needed_tola: 2.5,
        total_order_value: 520000,
        total_advance_paid: 200000,
        total_old_gold_credit: 100000,
        total_remaining_balance: 220000,
      },
    ],
    orders: [],
    purityBreakdown: [],
    statusBreakdown: [],
  };

  const totalCsv = buildCsvReport('total', mockData, 'Today');
  assert.ok(totalCsv.startsWith('\uFEFF'));
  assert.ok(totalCsv.includes('Complete Business Report'));
  assert.ok(totalCsv.includes('520000'));

  const goldCsv = buildCsvReport('gold', mockData, 'Today');
  assert.ok(goldCsv.includes('Gold Demand & Metal Report'));
  assert.ok(goldCsv.includes('2.5'));

  const moneyCsv = buildCsvReport('money', mockData, 'Today');
  assert.ok(moneyCsv.includes('Financial & Dues Report'));
  assert.ok(moneyCsv.includes('220000'));
});
