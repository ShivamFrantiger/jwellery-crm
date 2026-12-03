import { revalidatePath } from 'next/cache';
import { NextResponse, connection } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-response';
import {
  getShopInquiryThreadDetail,
  updateShopInquiryThread,
} from '@/lib/queries';
import { getEmployeeSession } from '@/lib/session';
import { updateInquiryThreadSchema } from '@/lib/validation';

export async function GET(
  request: Request,
  context: { params: Promise<{ threadId: string }> }
) {
  await connection();
  try {
    const session = await getEmployeeSession();
    if (!session) {
      throw new AppError('Not authenticated', 401, 'UNAUTHENTICATED');
    }

    const { threadId } = await context.params;
    const { searchParams } = new URL(request.url);
    const after = searchParams.get('after') ?? undefined;
    const markRead = searchParams.get('markRead') !== '0';

    const thread = await getShopInquiryThreadDetail(threadId, session, {
      after,
      markRead,
    });
    if (!thread) {
      return NextResponse.json(
        { error: 'Inquiry thread not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    return NextResponse.json({ thread });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ threadId: string }> }
) {
  try {
    const session = await getEmployeeSession();
    if (!session) {
      throw new AppError('Not authenticated', 401, 'UNAUTHENTICATED');
    }

    const { threadId } = await context.params;
    const body = await request.json();
    const parsed = updateInquiryThreadSchema.parse(body);

    const thread = await updateShopInquiryThread(threadId, session, {
      status: parsed.status,
    });

    revalidatePath('/employee');
    revalidatePath('/shop/inquiries');

    return NextResponse.json({ thread });
  } catch (error) {
    return handleApiError(error);
  }
}
