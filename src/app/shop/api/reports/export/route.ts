import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { resolveReportDateRange } from '@/lib/date';
import { getShopReportsData } from '@/lib/queries';
import {
  buildCsvReport,
  buildPdfReport,
  buildXlsxReport,
  type ExportFormat,
} from '@/lib/report-export';
import type { ReportTab } from '@/lib/types';

function parseReportType(raw: string | null): ReportTab {
  if (raw === 'gold' || raw === 'money') return raw;
  return 'total';
}

function parseFormat(raw: string | null): ExportFormat {
  if (raw === 'xlsx' || raw === 'pdf') return raw;
  return 'csv';
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const reportType = parseReportType(searchParams.get('report'));
  const format = parseFormat(searchParams.get('format'));

  const resolved = resolveReportDateRange({
    preset: searchParams.get('preset') ?? undefined,
    from: searchParams.get('from') ?? undefined,
    to: searchParams.get('to') ?? undefined,
  });

  try {
    const data = await getShopReportsData({
      from: resolved.from,
      to: resolved.to,
    });

    const dateTag =
      resolved.from && resolved.to
        ? resolved.from === resolved.to
          ? resolved.from
          : `${resolved.from}_to_${resolved.to}`
        : 'all-time';
    const baseFilename = `swarna-${reportType}-report-${dateTag}`;

    if (format === 'csv') {
      const csv = buildCsvReport(reportType, data, resolved.label);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${baseFilename}.csv"`,
        },
      });
    }

    if (format === 'xlsx') {
      const bytes = await buildXlsxReport(reportType, data, resolved.label);
      return new NextResponse(Buffer.from(bytes), {
        status: 200,
        headers: {
          'Content-Type':
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="${baseFilename}.xlsx"`,
        },
      });
    }

    const pdfBytes = buildPdfReport(reportType, data, resolved.label);
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${baseFilename}.pdf"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
