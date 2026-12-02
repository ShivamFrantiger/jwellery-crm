import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { connectDB } from '@/lib/db';
import { Customer } from '@/models';
import { normalizePhone } from '@/lib/pricing';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const phone = typeof body?.phone === 'string' ? body.phone : '';
    const normalized = normalizePhone(phone);

    if (normalized.replace(/^\+/, '').length < 6) {
      return NextResponse.json(
        { error: 'Enter a valid phone number (at least 6 digits)' },
        { status: 400 }
      );
    }

    await connectDB();
    const customer = await Customer.findOne({ phone: normalized }).lean();

    return NextResponse.json({
      exists: Boolean(customer),
      name: customer?.name ?? null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
