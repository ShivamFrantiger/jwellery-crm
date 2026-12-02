import { NextResponse } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-response';
import { connectDB } from '@/lib/db';
import { Customer } from '@/models';
import { normalizePhone } from '@/lib/pricing';
import { setCustomerSession } from '@/lib/session';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const phone = typeof body?.phone === 'string' ? body.phone : '';
    const normalized = normalizePhone(phone);

    await connectDB();
    const customer = await Customer.findOne({ phone: normalized }).lean();
    if (!customer) {
      throw new AppError(
        'No account found with that phone number',
        404,
        'NOT_FOUND'
      );
    }

    await setCustomerSession({
      customerId: String(customer._id),
      phone: customer.phone,
    });

    return NextResponse.json({
      customer: { id: String(customer._id), name: customer.name, phone: customer.phone },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
