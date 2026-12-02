import ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { SHOP_CONFIG } from './config';
import { ORDER_STATUS_META } from './order-status';
import { formatCurrency, formatTola, tolaToGrams } from './pricing';
import type { FullShopReportResponse, ReportTab } from './types';

export type ExportFormat = 'csv' | 'xlsx' | 'pdf';

const REPORT_TITLES: Record<ReportTab, string> = {
  total: 'Complete Business Report',
  gold: 'Gold Demand & Metal Report',
  money: 'Financial & Dues Report',
};

export function sanitizeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsvReport(
  reportType: ReportTab,
  data: FullShopReportResponse,
  rangeLabel: string
): string {
  const lines: string[] = [];
  const pushRow = (cells: Array<string | number | null | undefined>) => {
    lines.push(cells.map(sanitizeCsvCell).join(','));
  };

  pushRow([SHOP_CONFIG.shopName, REPORT_TITLES[reportType], rangeLabel]);
  pushRow([]);

  const s = data.summary;
  if (reportType === 'total') {
    pushRow([
      'Date',
      'Orders',
      'Pieces',
      'Gold Ordered (tola)',
      'Old Gold Taken (tola)',
      'Net Gold Needed (tola)',
      'Order Value',
      'Cash Paid',
      'Old Gold Credit',
      'Total Settled',
      'Left to Pay',
    ]);
    for (const d of data.days) {
      pushRow([
        d.date,
        d.order_count,
        d.total_pieces,
        d.requested_gold_tola,
        d.old_gold_received_tola,
        d.net_gold_needed_tola,
        d.total_order_value,
        d.total_advance_paid,
        d.total_old_gold_credit,
        d.total_advance_paid + d.total_old_gold_credit,
        d.total_remaining_balance,
      ]);
    }
    pushRow([
      'TOTAL',
      s.total_orders,
      s.total_pieces,
      s.total_gold_ordered_tola,
      s.total_old_gold_given_tola,
      s.net_gold_needed_tola,
      s.total_order_value,
      s.total_advance_paid,
      s.total_old_gold_credit,
      s.total_settled,
      s.total_remaining_balance,
    ]);
  } else if (reportType === 'gold') {
    pushRow([
      'Date',
      'Orders',
      'Pieces',
      'Gold Ordered (tola)',
      'Gold Ordered (g)',
      'Old Gold Taken (tola)',
      'Old Gold Taken (g)',
      'Net Gold Needed (tola)',
      'Net Gold Needed (g)',
    ]);
    for (const d of data.days) {
      pushRow([
        d.date,
        d.order_count,
        d.total_pieces,
        d.requested_gold_tola,
        tolaToGrams(d.requested_gold_tola),
        d.old_gold_received_tola,
        tolaToGrams(d.old_gold_received_tola),
        d.net_gold_needed_tola,
        tolaToGrams(d.net_gold_needed_tola),
      ]);
    }
    pushRow([
      'TOTAL',
      s.total_orders,
      s.total_pieces,
      s.total_gold_ordered_tola,
      tolaToGrams(s.total_gold_ordered_tola),
      s.total_old_gold_given_tola,
      tolaToGrams(s.total_old_gold_given_tola),
      s.net_gold_needed_tola,
      tolaToGrams(s.net_gold_needed_tola),
    ]);
  } else {
    pushRow([
      'Date',
      'Orders',
      'Order Value',
      'Cash Paid',
      'Old Gold Credit',
      'Total Received',
      'Left to Get',
    ]);
    for (const d of data.days) {
      pushRow([
        d.date,
        d.order_count,
        d.total_order_value,
        d.total_advance_paid,
        d.total_old_gold_credit,
        d.total_advance_paid + d.total_old_gold_credit,
        d.total_remaining_balance,
      ]);
    }
    pushRow([
      'TOTAL',
      s.total_orders,
      s.total_order_value,
      s.total_advance_paid,
      s.total_old_gold_credit,
      s.total_settled,
      s.total_remaining_balance,
    ]);
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

export async function buildXlsxReport(
  reportType: ReportTab,
  data: FullShopReportResponse,
  rangeLabel: string
): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  wb.creator = SHOP_CONFIG.shopName;
  wb.created = new Date();

  const s = data.summary;
  const summarySheet = wb.addWorksheet('Summary');
  summarySheet.columns = [
    { header: 'Metric', key: 'metric', width: 32 },
    { header: 'Value', key: 'value', width: 24 },
  ];
  summarySheet.addRows([
    { metric: 'Shop Name', value: SHOP_CONFIG.shopName },
    { metric: 'Report', value: REPORT_TITLES[reportType] },
    { metric: 'Date Range', value: rangeLabel },
    { metric: 'Total Orders', value: s.total_orders },
    { metric: 'Total Pieces', value: s.total_pieces },
  ]);

  if (reportType === 'total' || reportType === 'gold') {
    summarySheet.addRows([
      { metric: 'Gold Ordered (tola)', value: s.total_gold_ordered_tola },
      { metric: 'Gold Ordered (g)', value: tolaToGrams(s.total_gold_ordered_tola) },
      { metric: 'Old Gold Taken (tola)', value: s.total_old_gold_given_tola },
      { metric: 'Old Gold Taken (g)', value: tolaToGrams(s.total_old_gold_given_tola) },
      { metric: 'Net Gold Needed (tola)', value: s.net_gold_needed_tola },
      { metric: 'Net Gold Needed (g)', value: tolaToGrams(s.net_gold_needed_tola) },
    ]);
  }

  if (reportType === 'total' || reportType === 'money') {
    summarySheet.addRows([
      { metric: 'Total Order Value', value: s.total_order_value },
      { metric: 'Cash / Advance Paid', value: s.total_advance_paid },
      { metric: 'Old Gold Credit', value: s.total_old_gold_credit },
      { metric: 'Total Settled', value: s.total_settled },
      { metric: 'Left to Collect', value: s.total_remaining_balance },
      { metric: 'Collection Rate (%)', value: s.collection_rate_pct },
    ]);
  }
  summarySheet.getRow(1).font = { bold: true };

  const dailySheet = wb.addWorksheet('Daily Breakdown');
  if (reportType === 'gold') {
    dailySheet.columns = [
      { header: 'Date', key: 'date', width: 14 },
      { header: 'Orders', key: 'orders', width: 10 },
      { header: 'Pieces', key: 'pieces', width: 10 },
      { header: 'Ordered (tola)', key: 'reqTola', width: 16 },
      { header: 'Ordered (g)', key: 'reqG', width: 14 },
      { header: 'Old Gold (tola)', key: 'oldTola', width: 16 },
      { header: 'Old Gold (g)', key: 'oldG', width: 14 },
      { header: 'Net Needed (tola)', key: 'netTola', width: 18 },
    ];
    for (const d of data.days) {
      dailySheet.addRow({
        date: d.date,
        orders: d.order_count,
        pieces: d.total_pieces,
        reqTola: d.requested_gold_tola,
        reqG: tolaToGrams(d.requested_gold_tola),
        oldTola: d.old_gold_received_tola,
        oldG: tolaToGrams(d.old_gold_received_tola),
        netTola: d.net_gold_needed_tola,
      });
    }
  } else if (reportType === 'money') {
    dailySheet.columns = [
      { header: 'Date', key: 'date', width: 14 },
      { header: 'Orders', key: 'orders', width: 10 },
      { header: 'Order Value', key: 'val', width: 16 },
      { header: 'Cash Paid', key: 'cash', width: 16 },
      { header: 'Old Gold Credit', key: 'oldVal', width: 16 },
      { header: 'Total Received', key: 'settled', width: 16 },
      { header: 'Left to Get', key: 'due', width: 16 },
    ];
    for (const d of data.days) {
      dailySheet.addRow({
        date: d.date,
        orders: d.order_count,
        val: d.total_order_value,
        cash: d.total_advance_paid,
        oldVal: d.total_old_gold_credit,
        settled: d.total_advance_paid + d.total_old_gold_credit,
        due: d.total_remaining_balance,
      });
    }
  } else {
    dailySheet.columns = [
      { header: 'Date', key: 'date', width: 14 },
      { header: 'Orders', key: 'orders', width: 10 },
      { header: 'Pieces', key: 'pieces', width: 10 },
      { header: 'Gold Ordered (tola)', key: 'reqTola', width: 18 },
      { header: 'Old Gold (tola)', key: 'oldTola', width: 16 },
      { header: 'Net Gold (tola)', key: 'netTola', width: 16 },
      { header: 'Order Value', key: 'val', width: 16 },
      { header: 'Total Settled', key: 'settled', width: 16 },
      { header: 'Left to Pay', key: 'due', width: 16 },
    ];
    for (const d of data.days) {
      dailySheet.addRow({
        date: d.date,
        orders: d.order_count,
        pieces: d.total_pieces,
        reqTola: d.requested_gold_tola,
        oldTola: d.old_gold_received_tola,
        netTola: d.net_gold_needed_tola,
        val: d.total_order_value,
        settled: d.total_advance_paid + d.total_old_gold_credit,
        due: d.total_remaining_balance,
      });
    }
  }
  dailySheet.getRow(1).font = { bold: true };

  const ordersSheet = wb.addWorksheet(
    reportType === 'money' ? 'Pending Dues & Orders' : 'Order Details'
  );
  ordersSheet.columns = [
    { header: 'Date', key: 'date', width: 12 },
    { header: 'Customer', key: 'customer', width: 22 },
    { header: 'Phone', key: 'phone', width: 16 },
    { header: 'Items', key: 'items', width: 28 },
    { header: 'Gold (tola)', key: 'gold', width: 12 },
    { header: 'Old Gold (tola)', key: 'oldGold', width: 14 },
    { header: 'Order Value', key: 'total', width: 14 },
    { header: 'Paid + Credit', key: 'settled', width: 14 },
    { header: 'Remaining Due', key: 'due', width: 14 },
    { header: 'Status', key: 'status', width: 18 },
  ];
  for (const o of data.orders) {
    ordersSheet.addRow({
      date: o.local_date,
      customer: o.customer_name,
      phone: o.customer_phone,
      items: o.items_summary,
      gold: o.total_gold_tola,
      oldGold: o.old_gold_tola,
      total: o.total_amount,
      settled: o.total_settled,
      due: o.remaining_amount,
      status: ORDER_STATUS_META[o.status]?.label ?? o.status,
    });
  }
  ordersSheet.getRow(1).font = { bold: true };

  const buffer = await wb.xlsx.writeBuffer();
  return new Uint8Array(buffer);
}

export function buildPdfReport(
  reportType: ReportTab,
  data: FullShopReportResponse,
  rangeLabel: string
): Uint8Array {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const s = data.summary;

  doc.setFontSize(16);
  doc.text(`${SHOP_CONFIG.shopName} — ${REPORT_TITLES[reportType]}`, 40, 40);
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`${SHOP_CONFIG.district} | Range: ${rangeLabel}`, 40, 58);

  const summaryRows: Array<[string, string]> = [
    ['Orders / Pieces', `${s.total_orders} orders / ${s.total_pieces} pcs`],
  ];
  if (reportType === 'total' || reportType === 'gold') {
    summaryRows.push(
      ['Gold Ordered', `${formatTola(s.total_gold_ordered_tola)} tola (${formatTola(tolaToGrams(s.total_gold_ordered_tola))} g)`],
      ['Old Gold Taken', `${formatTola(s.total_old_gold_given_tola)} tola (${formatTola(tolaToGrams(s.total_old_gold_given_tola))} g)`],
      ['Net Gold Needed', `${formatTola(s.net_gold_needed_tola)} tola`]
    );
  }
  if (reportType === 'total' || reportType === 'money') {
    summaryRows.push(
      ['Total Order Value', formatCurrency(s.total_order_value)],
      ['Cash Paid + Old Gold Credit', `${formatCurrency(s.total_advance_paid)} + ${formatCurrency(s.total_old_gold_credit)}`],
      ['Left to Collect', `${formatCurrency(s.total_remaining_balance)} (${s.collection_rate_pct}% collected)`]
    );
  }

  autoTable(doc, {
    startY: 72,
    head: [['Key Metric', 'Summary']],
    body: summaryRows,
    theme: 'grid',
    headStyles: { fillColor: [180, 83, 9] },
    styles: { fontSize: 9, cellPadding: 4 },
    tableWidth: 420,
  });

  const dailyStartY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 180;

  if (reportType === 'gold') {
    autoTable(doc, {
      startY: dailyStartY + 18,
      head: [['Date', 'Orders', 'Ordered (tola)', 'Ordered (g)', 'Old Gold (tola)', 'Net Needed (tola)']],
      body: data.days.map((d) => [
        d.date,
        String(d.order_count),
        formatTola(d.requested_gold_tola),
        formatTola(tolaToGrams(d.requested_gold_tola)),
        formatTola(d.old_gold_received_tola),
        formatTola(d.net_gold_needed_tola),
      ]),
      headStyles: { fillColor: [41, 37, 36] },
      styles: { fontSize: 8.5 },
    });
  } else if (reportType === 'money') {
    autoTable(doc, {
      startY: dailyStartY + 18,
      head: [['Date', 'Orders', 'Order Value', 'Cash Paid', 'Old Gold Credit', 'Left to Get']],
      body: data.days.map((d) => [
        d.date,
        String(d.order_count),
        formatCurrency(d.total_order_value),
        formatCurrency(d.total_advance_paid),
        formatCurrency(d.total_old_gold_credit),
        formatCurrency(d.total_remaining_balance),
      ]),
      headStyles: { fillColor: [41, 37, 36] },
      styles: { fontSize: 8.5 },
    });
  } else {
    autoTable(doc, {
      startY: dailyStartY + 18,
      head: [['Date', 'Orders', 'Gold (tola)', 'Old Gold (tola)', 'Net Gold (tola)', 'Order Value', 'Settled', 'Left to Pay']],
      body: data.days.map((d) => [
        d.date,
        String(d.order_count),
        formatTola(d.requested_gold_tola),
        formatTola(d.old_gold_received_tola),
        formatTola(d.net_gold_needed_tola),
        formatCurrency(d.total_order_value),
        formatCurrency(d.total_advance_paid + d.total_old_gold_credit),
        formatCurrency(d.total_remaining_balance),
      ]),
      headStyles: { fillColor: [41, 37, 36] },
      styles: { fontSize: 8.5 },
    });
  }

  return new Uint8Array(doc.output('arraybuffer'));
}
