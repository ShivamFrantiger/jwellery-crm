import { revalidatePath } from 'next/cache';
import { NextResponse, connection } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { getOrderDetail, updateOrder } from '@/lib/queries';
import { updateOrderSchema } from '@/lib/validation';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await connection();
  try {
    const { id } = await context.params;
    const order = await getOrderDetail(id);
    if (!order) {
      return NextResponse.json(
        { error: 'Order not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }
    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateOrderSchema.parse(body);
    const order = await updateOrder(id, parsed);
    if (!order) {
      return NextResponse.json(
        { error: 'Order not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    revalidatePath('/shop');
    revalidatePath('/shop/orders');
    revalidatePath(`/shop/orders/${id}`);
    revalidatePath('/shop/makers');
    revalidatePath('/shop/reports');
    revalidatePath('/shop/customers');

    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error);
  }
}
