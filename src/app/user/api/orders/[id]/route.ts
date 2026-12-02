import { NextResponse } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-response';
import { getOrderDetail } from '@/lib/queries';
import { getCustomerSession } from '@/lib/session';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getCustomerSession();
    if (!session) {
      throw new AppError('Not authenticated', 401, 'UNAUTHENTICATED');
    }

    const { id } = await context.params;
    const order = await getOrderDetail(id);
    if (!order || order.customer_id !== session.customerId) {
      return NextResponse.json(
        { error: 'Order not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    // Never expose maker identity to customers
    return NextResponse.json({
      order: { ...order, maker_id: null, maker: null },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
