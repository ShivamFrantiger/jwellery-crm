'use client';

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { SHOP_CONFIG } from '@/lib/config';
import { formatDisplayDate } from '@/lib/date';
import {
  formatCurrency,
  formatPurity,
  formatTola,
  roundCurrency,
} from '@/lib/pricing';

export interface BillPdfItem {
  item_name: string;
  quantity: number;
  weight_tola: number;
  purity_karat: number;
  gold_rate_per_tola: number;
  gold_amount: number;
  total_making_charge: number;
  total_amount: number;
}

export interface BillPdfOldGold {
  description: string;
  gold_tola: number;
  purity_karat: number;
  depreciation_percentage: number;
  total_amount: number;
}

export interface BillPdfData {
  orderId: string;
  orderDate: string;
  status: string;
  isQuote?: boolean;
  customerName?: string;
  customerPhone?: string;
  items: BillPdfItem[];
  oldGold: BillPdfOldGold[];
  goldPrice: number;
  makingCharge: number;
  subtotal: number;
  goldGst: number;
  makingGst: number;
  grandTotal: number;
  advanceAmount: number;
  oldGoldValue: number;
  remainingDue: number;
}

export function generateBillPdf(data: BillPdfData): {
  doc: jsPDF;
  filename: string;
} {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const shortId = data.orderId.slice(-8).toUpperCase();
  const title = data.isQuote ? 'ESTIMATE / QUOTE' : 'TAX INVOICE / BILL';

  // Header
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(SHOP_CONFIG.shopName, 14, 18);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100);
  doc.text(title, 14, 24);

  doc.setTextColor(0);
  doc.setFontSize(9);
  doc.text(`Order #: ${shortId}`, 196, 18, { align: 'right' });
  doc.text(`Date: ${formatDisplayDate(data.orderDate)}`, 196, 23, {
    align: 'right',
  });

  if (data.customerName || data.customerPhone) {
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Billed To:', 14, 34);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    let y = 39;
    if (data.customerName) {
      doc.text(data.customerName, 14, y);
      y += 4.5;
    }
    if (data.customerPhone) {
      doc.text(`Phone: ${data.customerPhone}`, 14, y);
    }
  }

  // Items Table
  autoTable(doc, {
    startY: 50,
    head: [
      [
        'Item',
        'Pcs',
        'Weight (tola)',
        'Purity',
        'Gold Rate',
        'Gold Amt',
        'Making',
        'Total',
      ],
    ],
    body: data.items.map((item) => [
      item.item_name,
      String(item.quantity),
      formatTola(item.weight_tola),
      formatPurity(item.purity_karat),
      formatCurrency(item.gold_rate_per_tola),
      formatCurrency(item.gold_amount),
      formatCurrency(item.total_making_charge),
      formatCurrency(item.total_amount),
    ]),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [180, 83, 9], textColor: 255 },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
    },
  });

  let nextY =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 80) + 8;

  // Old Gold Table (if any)
  if (data.oldGold.length > 0) {
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Old Gold Exchange', 14, nextY);
    autoTable(doc, {
      startY: nextY + 3,
      head: [['Description', 'Weight (tola)', 'Purity', 'Dep. %', 'Value']],
      body: data.oldGold.map((og) => [
        og.description || 'Old Gold',
        formatTola(og.gold_tola),
        formatPurity(og.purity_karat),
        `${roundCurrency(og.depreciation_percentage)}%`,
        formatCurrency(og.total_amount),
      ]),
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [87, 83, 78], textColor: 255 },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
      },
    });
    nextY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
        ?.finalY ?? nextY + 20) + 8;
  }

  // Summary rows
  const summaryRows: [string, string][] = [
    ['Total Gold', formatCurrency(data.goldPrice)],
    ['Total Making', formatCurrency(data.makingCharge)],
    ['Subtotal', formatCurrency(data.subtotal)],
    ['GST on Gold (3%)', formatCurrency(data.goldGst)],
    ['GST on Making (5%)', formatCurrency(data.makingGst)],
    ['Grand Total', formatCurrency(data.grandTotal)],
    ['Less: Paid via Cash', `- ${formatCurrency(data.advanceAmount)}`],
    ['Less: Paid via Old Gold', `- ${formatCurrency(data.oldGoldValue)}`],
    ['Balance Due', formatCurrency(data.remainingDue)],
  ];

  autoTable(doc, {
    startY: nextY,
    margin: { left: 110 },
    body: summaryRows,
    theme: 'plain',
    styles: { fontSize: 9, cellPadding: 1.8 },
    columnStyles: {
      0: { fontStyle: 'normal', textColor: [87, 83, 78] },
      1: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell(hookData) {
      const label = summaryRows[hookData.row.index]?.[0];
      if (label === 'Grand Total' || label === 'Balance Due') {
        hookData.cell.styles.fontStyle = 'bold';
        hookData.cell.styles.fontSize = 10;
      }
    },
  });

  const filename = `Bill_${shortId}.pdf`;
  return { doc, filename };
}

export function buildWhatsAppBillText(data: BillPdfData): string {
  const shortId = data.orderId.slice(-8).toUpperCase();
  const lines = [
    `*${SHOP_CONFIG.shopName}*`,
    `${data.isQuote ? 'Estimate' : 'Bill'} #${shortId}`,
    `Date: ${formatDisplayDate(data.orderDate)}`,
    data.customerName ? `Customer: ${data.customerName}` : '',
    '',
    '*Items:*',
    ...data.items.map(
      (i) =>
        `• ${i.item_name} (${i.quantity} pc, ${formatTola(i.weight_tola)} tola) - ${formatCurrency(i.total_amount)}`
    ),
    '',
    `Subtotal: ${formatCurrency(data.subtotal)}`,
    `GST on Gold (3%): ${formatCurrency(data.goldGst)}`,
    `GST on Making (5%): ${formatCurrency(data.makingGst)}`,
    `*Grand Total: ${formatCurrency(data.grandTotal)}*`,
    `Paid (Cash): ${formatCurrency(data.advanceAmount)}`,
    data.oldGoldValue > 0
      ? `Paid (Old Gold): ${formatCurrency(data.oldGoldValue)}`
      : '',
    `*Balance Due: ${formatCurrency(data.remainingDue)}*`,
  ];
  return lines.filter((l) => l !== '').join('\n');
}
