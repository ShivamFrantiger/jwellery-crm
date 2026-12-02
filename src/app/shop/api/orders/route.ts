import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { ORDER_STATUSES, type OrderStatus } from '@/lib/order-status';
import { createOrderTransactional, listOrders } from '@/lib/queries';
import { createOrderSchema } from '@/lib/validation';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get('status');
  const phone = searchParams.get('phone') ?? undefined;
  const date = searchParams.get('date') ?? undefined;
  const limitParam = searchParams.get('limit');

  try {

    const status =
      statusParam && ORDER_STATUSES.includes(statusParam as OrderStatus)
        ? (statusParam as OrderStatus)
        : undefined;

    const limit = limitParam ? Math.min(200, Math.max(1, Number(limitParam))) : undefined;

    const orders = await listOrders({ status, phone, date, limit });
    return NextResponse.json({ orders });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createOrderSchema.parse(body);
    const order = await createOrderTransactional(parsed);

    revalidatePath('/shop');
    revalidatePath('/shop/orders');
    revalidatePath('/shop/makers');
    revalidatePath('/shop/reports');
    revalidatePath('/shop/customers');

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
