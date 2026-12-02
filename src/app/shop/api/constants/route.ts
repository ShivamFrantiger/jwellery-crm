import { revalidatePath } from 'next/cache';
import { NextResponse, connection } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { getActiveConstants, upsertConstants } from '@/lib/queries';
import { constantsSchema } from '@/lib/validation';

export async function GET() {
  await connection();
  try {
    const constant = await getActiveConstants();
    return NextResponse.json({ constant });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const parsed = constantsSchema.parse(body);
    const constant = await upsertConstants(parsed);

    revalidatePath('/shop');
    revalidatePath('/shop/orders/new');

    return NextResponse.json({ constant });
  } catch (error) {
    return handleApiError(error);
  }
}
