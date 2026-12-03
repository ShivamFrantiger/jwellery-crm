import { NextResponse, connection } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-response';
import { listShopInquiryThreads } from '@/lib/queries';
import { getAdminSession } from '@/lib/session';

export async function GET(request: Request) {
  await connection();
  try {
    const session = await getAdminSession();
    if (!session) {
      throw new AppError('Not authenticated', 401, 'UNAUTHENTICATED');
    }

    const { searchParams } = new URL(request.url);
    const employeeId = searchParams.get('employeeId') ?? undefined;
    const threads = await listShopInquiryThreads(session, employeeId);

    return NextResponse.json({ threads });
  } catch (error) {
    return handleApiError(error);
  }
}
