import { revalidatePath } from 'next/cache';
import { NextResponse, connection } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-response';
import { SHOP_CONFIG } from '@/lib/config';
import {
  getUserInquiryThread,
  sendCustomerInquiryMessage,
} from '@/lib/queries';
import { getCustomerSession } from '@/lib/session';
import { sendInquiryMessageSchema } from '@/lib/validation';

export async function GET(request: Request) {
  await connection();
  try {
    const session = await getCustomerSession();
    if (!session) {
      throw new AppError('Not authenticated', 401, 'UNAUTHENTICATED');
    }

    const { searchParams } = new URL(request.url);
    const after = searchParams.get('after') ?? undefined;
    const markRead = searchParams.get('markRead') !== '0';

    const thread = await getUserInquiryThread(session.customerId, {
      after,
      markRead,
    });

    return NextResponse.json({
      shop_name: SHOP_CONFIG.shopName,
      thread,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCustomerSession();
    if (!session) {
      throw new AppError('Not authenticated', 401, 'UNAUTHENTICATED');
    }

    const body = await request.json();
    const parsed = sendInquiryMessageSchema.parse(body);

    const result = await sendCustomerInquiryMessage(session.customerId, parsed);

    revalidatePath('/user/inquiries');
    revalidatePath('/shop/inquiries');
    revalidatePath('/shop/employees');

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
