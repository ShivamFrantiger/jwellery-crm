import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { confirmQuoteOrder } from '@/lib/queries';
import { confirmQuoteSchema } from '@/lib/validation';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = confirmQuoteSchema.parse(body);
    const order = await confirmQuoteOrder(id, parsed);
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
