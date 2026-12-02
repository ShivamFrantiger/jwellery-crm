import { NextResponse } from 'next/server';
import { handleApiError, AppError } from '@/lib/api-response';
import { createQuoteRequest, getOrdersForCustomer } from '@/lib/queries';
import { getCustomerSession } from '@/lib/session';
import { createQuoteRequestSchema } from '@/lib/validation';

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
    const parsed = createQuoteRequestSchema.parse(body);
    const order = await createQuoteRequest(session.customerId, parsed);
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
