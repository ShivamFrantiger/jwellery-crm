import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { getDailyGoldDemandReport } from '@/lib/queries';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const from = searchParams.get('from') ?? undefined;
  const to = searchParams.get('to') ?? undefined;

  try {

    const report = await getDailyGoldDemandReport({ from, to });
    return NextResponse.json(report);
  } catch (error) {
    return handleApiError(error);
  }
}
