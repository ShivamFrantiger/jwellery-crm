import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { handleApiError, AppError } from '@/lib/api-response';
import {
  createCatalogueOrder,
  createQuoteRequest,
  getOrdersForCustomer,
} from '@/lib/queries';
import { getCustomerSession } from '@/lib/session';
import {
  createCatalogueOrderSchema,
  createQuoteRequestSchema,
} from '@/lib/validation';

export async function GET() {
  try {
    const session = await getCustomerSession();
    if (!session) {
      throw new AppError('Not authenticated', 401, 'UNAUTHENTICATED');
    }
    const orders = await getOrdersForCustomer(session.customerId);
    return NextResponse.json({ orders });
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
    const isCatalogueOrder =
      Array.isArray(body?.items) &&
      body.items.length > 0 &&
      typeof body.items[0]?.catalog_item_id === 'string';

    const order = isCatalogueOrder
      ? await createCatalogueOrder(
          session.customerId,
          createCatalogueOrderSchema.parse(body)
        )
      : await createQuoteRequest(
          session.customerId,
          createQuoteRequestSchema.parse(body)
        );

    revalidatePath('/user');
    revalidatePath('/shop');
    revalidatePath('/shop/orders');

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
