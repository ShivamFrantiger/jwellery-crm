import { NextResponse, connection } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-response';
import { listShopInquiryThreads } from '@/lib/queries';
import { getEmployeeSession } from '@/lib/session';

export async function GET() {
  await connection();
  try {
    const session = await getEmployeeSession();
    if (!session) {
      throw new AppError('Not authenticated', 401, 'UNAUTHENTICATED');
    }

    const threads = await listShopInquiryThreads(session);
    return NextResponse.json({ threads });
  } catch (error) {
    return handleApiError(error);
  }
}
