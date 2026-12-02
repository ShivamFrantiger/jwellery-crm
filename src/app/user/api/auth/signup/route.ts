import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handleApiError } from '@/lib/api-response';
import { connectDB } from '@/lib/db';
import { Customer } from '@/models';
import { normalizePhone } from '@/lib/pricing';
import { setCustomerSession } from '@/lib/session';

const signupSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => normalizePhone(val).replace(/^\+/, '').length >= 6,
      'Enter a valid phone number (at least 6 digits)'
    ),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = signupSchema.parse(body);
    const normalized = normalizePhone(parsed.phone);

    await connectDB();
    const customer = await Customer.findOneAndUpdate(
      { phone: normalized },
      {
        $setOnInsert: { phone: normalized, name: parsed.name },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await setCustomerSession({
      customerId: String(customer._id),
      phone: customer.phone,
    });

    return NextResponse.json(
      { customer: { id: String(customer._id), name: customer.name, phone: customer.phone } },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
