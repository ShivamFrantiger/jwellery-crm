import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import {
  listCustomersWithStats,
  lookupCustomerByPhone,
} from '@/lib/queries';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const phone = searchParams.get('phone');
  const search = searchParams.get('search') ?? undefined;

  try {

    if (phone && phone.trim()) {
      const result = await lookupCustomerByPhone(phone);
      if (!result) {
        return NextResponse.json(
          { error: 'No customer found with that phone number', code: 'NOT_FOUND' },
          { status: 404 }
        );
      }
      return NextResponse.json(result);
    }

    const customers = await listCustomersWithStats(search);
    return NextResponse.json({ customers });
  } catch (error) {
    return handleApiError(error);
  }
}
