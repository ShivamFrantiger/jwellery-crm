'use client';

import { useState } from 'react';
import { Download, MessageCircle } from 'lucide-react';
import {
  buildWhatsAppBillText,
  generateBillPdf,
  type BillPdfData,
} from '@/lib/bill-pdf';

export function DownloadBillPdfButton({
  billData,
  label = 'Download PDF',
}: {
  billData: BillPdfData;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);

  function handleDownload() {
    setBusy(true);
    try {
      const { doc, filename } = generateBillPdf(billData);
      doc.save(filename);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={busy}
      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-stone-800 hover:bg-stone-50 disabled:opacity-60"
    >
      <Download className="h-4 w-4 text-amber-700" />
      {busy ? 'Generating...' : label}
    </button>
  );
}

function formatWhatsAppPhone(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function ShareBillWhatsAppButton({
  billData,
}: {
  billData: BillPdfData;
}) {
  const [busy, setBusy] = useState(false);

  async function handleShare() {
    setBusy(true);
    try {
      const { doc, filename } = generateBillPdf(billData);
      const text = buildWhatsAppBillText(billData);
      const pdfBlob = doc.output('blob');
      const pdfFile = new File([pdfBlob], filename, { type: 'application/pdf' });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [pdfFile] })
      ) {
        await navigator.share({
          title: `Bill #${billData.orderId.slice(-8).toUpperCase()}`,
          text,
          files: [pdfFile],
        });
        return;
      }

      // Fallback for desktop browsers: download PDF and open WhatsApp with text
      doc.save(filename);
      const phone = formatWhatsAppPhone(billData.customerPhone);
      const waUrl = phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
        : `https://wa.me/?text=${encodeURIComponent(text)}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      // Ignore user-cancelled share sheets
      if (err instanceof Error && err.name === 'AbortError') return;
      throw err;
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      disabled={busy}
      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
    >
      <MessageCircle className="h-4 w-4" />
      {busy ? 'Preparing...' : 'Share on WhatsApp'}
    </button>
  );
}
