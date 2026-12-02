'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  Coins,
  Download,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  LayoutGrid,
  Printer,
  X,
} from 'lucide-react';
import type { ReportDatePreset, ResolvedDateRange } from '@/lib/date';
import type { FullShopReportResponse, ReportTab } from '@/lib/types';
import { GoldReportView } from './GoldReportView';
import { MoneyReportView } from './MoneyReportView';
import { TotalReportView } from './TotalReportView';

const TABS: Array<{ id: ReportTab; label: string; icon: typeof LayoutGrid }> = [
  { id: 'total', label: 'Complete Report', icon: LayoutGrid },
  { id: 'gold', label: 'Gold Report', icon: Coins },
  { id: 'money', label: 'Money & Dues', icon: IndianRupee },
];

const PRESETS: Array<{ id: ReportDatePreset; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'week', label: 'Last Week' },
  { id: 'month', label: 'Last Month' },
  { id: 'all', label: 'All Time' },
];

export function ReportsDashboard({
  activeTab,
  resolvedRange,
  data,
}: {
  activeTab: ReportTab;
  resolvedRange: ResolvedDateRange;
  data: FullShopReportResponse;
}) {
  const router = useRouter();
  const [showCustom, setShowCustom] = useState(resolvedRange.preset === 'custom');
  const [customFrom, setCustomFrom] = useState(resolvedRange.from ?? '');
  const [customTo, setCustomTo] = useState(resolvedRange.to ?? '');

  // Custom export modal state
  const [exportOpen, setExportOpen] = useState(false);
  const [expReport, setExpReport] = useState<ReportTab>(activeTab);
  const [expPreset, setExpPreset] = useState<ReportDatePreset>(resolvedRange.preset);
  const [expFrom, setExpFrom] = useState(resolvedRange.from ?? '');
  const [expTo, setExpTo] = useState(resolvedRange.to ?? '');

  function navigateWith(params: {
    tab?: ReportTab;
    preset?: ReportDatePreset;
    from?: string;
    to?: string;
  }) {
    const sp = new URLSearchParams();
    sp.set('tab', params.tab ?? activeTab);
    const nextPreset = params.preset ?? resolvedRange.preset;
    sp.set('preset', nextPreset);
    if (nextPreset === 'custom') {
      if (params.from) sp.set('from', params.from);
      if (params.to) sp.set('to', params.to);
    }
    router.push(`/shop/reports?${sp.toString()}`);
  }

  function buildExportUrl(
    report: ReportTab,
    format: 'csv' | 'xlsx' | 'pdf',
    preset: ReportDatePreset,
    from?: string,
    to?: string
  ) {
    const sp = new URLSearchParams();
    sp.set('report', report);
    sp.set('format', format);
    sp.set('preset', preset);
    if (preset === 'custom') {
      if (from) sp.set('from', from);
      if (to) sp.set('to', to);
    }
    return `/shop/api/reports/export?${sp.toString()}`;
  }

  function handleCustomSubmit(e: React.FormEvent) {
    e.preventDefault();
    navigateWith({ preset: 'custom', from: customFrom, to: customTo });
  }

  return (
    <div className="space-y-6">
      {/* Top Control Bar: Tabs + Exports */}
      <div className="flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* 3 Separate Report Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-stone-100 p-1">
            {TABS.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => navigateWith({ tab: t.id })}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-amber-700 text-white shadow-xs'
                      : 'text-stone-700 hover:bg-white hover:text-stone-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* 1-Click Export Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={buildExportUrl(
                activeTab,
                'csv',
                resolvedRange.preset,
                resolvedRange.from,
                resolvedRange.to
              )}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </a>
            <a
              href={buildExportUrl(
                activeTab,
                'xlsx',
                resolvedRange.preset,
                resolvedRange.from,
                resolvedRange.to
              )}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Excel (.xlsx)
            </a>
            <a
              href={buildExportUrl(
                activeTab,
                'pdf',
                resolvedRange.preset,
                resolvedRange.from,
                resolvedRange.to
              )}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100"
            >
              <FileText className="h-3.5 w-3.5" />
              PDF
            </a>
            <button
              type="button"
              onClick={() => {
                setExpReport(activeTab);
                setExpPreset(resolvedRange.preset);
                setExpFrom(resolvedRange.from ?? '');
                setExpTo(resolvedRange.to ?? '');
                setExportOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
            >
              <Calendar className="h-3.5 w-3.5" />
              Custom Export
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-800"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
          </div>
        </div>

        {/* Date Preset Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((p) => {
              const isSelected = resolvedRange.preset === p.id && !showCustom;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setShowCustom(false);
                    navigateWith({ preset: p.id });
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    isSelected
                      ? 'bg-stone-900 text-white'
                      : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowCustom((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                showCustom || resolvedRange.preset === 'custom'
                  ? 'bg-stone-900 text-white'
                  : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              Custom Range
            </button>
          </div>

          <div className="text-xs font-medium text-stone-600">
            Showing: <span className="text-stone-900">{resolvedRange.label}</span>
          </div>
        </div>

        {/* Custom Range Form */}
        {showCustom && (
          <form
            onSubmit={handleCustomSubmit}
            className="flex flex-wrap items-end gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3"
          >
            <label className="block">
              <span className="text-xs font-medium text-stone-700">From Date</span>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="mt-1 block rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-stone-700">To Date</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="mt-1 block rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs"
              />
            </label>
            <button
              type="submit"
              className="rounded-lg bg-amber-700 px-4 py-1.5 text-xs font-medium text-white hover:bg-amber-800"
            >
              Apply Range
            </button>
          </form>
        )}
      </div>

      {/* Active Report View */}
      {activeTab === 'total' && <TotalReportView data={data} />}
      {activeTab === 'gold' && <GoldReportView data={data} />}
      {activeTab === 'money' && <MoneyReportView data={data} />}

      {/* Custom Export Modal */}
      {exportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 print:hidden">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="text-base font-semibold text-stone-900">
                Export Custom Report
              </h3>
              <button
                type="button"
                onClick={() => setExportOpen(false)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700">
                  1. Select Report
                </label>
                <select
                  value={expReport}
                  onChange={(e) => setExpReport(e.target.value as ReportTab)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                >
                  <option value="total">Complete Report (All-in-One)</option>
                  <option value="gold">Gold Report (Ordered, Old Gold, Needed)</option>
                  <option value="money">Money &amp; Dues Report</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700">
                  2. Select Date Range
                </label>
                <select
                  value={expPreset}
                  onChange={(e) => setExpPreset(e.target.value as ReportDatePreset)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                >
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="week">Last Week (7 Days)</option>
                  <option value="month">Last Month (30 Days)</option>
                  <option value="all">All Time (Total)</option>
                  <option value="custom">Custom Range</option>
                </select>
              </div>

              {expPreset === 'custom' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-medium text-stone-700">From</span>
                    <input
                      type="date"
                      value={expFrom}
                      onChange={(e) => setExpFrom(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-stone-700">To</span>
                    <input
                      type="date"
                      value={expTo}
                      onChange={(e) => setExpTo(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm"
                    />
                  </label>
                </div>
              )}

              <div>
                <span className="block text-xs font-medium text-stone-700 mb-2">
                  3. Download Format
                </span>
                <div className="grid grid-cols-3 gap-2">
                  <a
                    href={buildExportUrl(expReport, 'csv', expPreset, expFrom, expTo)}
                    onClick={() => setExportOpen(false)}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-stone-300 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    CSV
                  </a>
                  <a
                    href={buildExportUrl(expReport, 'xlsx', expPreset, expFrom, expTo)}
                    onClick={() => setExportOpen(false)}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    XLSX
                  </a>
                  <a
                    href={buildExportUrl(expReport, 'pdf', expPreset, expFrom, expTo)}
                    onClick={() => setExportOpen(false)}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    PDF
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
