import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-response';
import { sendShopInquiryReply } from '@/lib/queries';
import { getEmployeeSession } from '@/lib/session';
import { shopInquiryReplySchema } from '@/lib/validation';

export async function POST(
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
    const parsed = shopInquiryReplySchema.parse(body);

    const result = await sendShopInquiryReply(threadId, session, parsed.body);

    revalidatePath('/employee');
    revalidatePath('/shop/inquiries');
    revalidatePath('/user/inquiries');

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
