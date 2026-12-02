import { revalidatePath } from 'next/cache';
import { NextResponse, connection } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import {
  createMaker,
  listMakers,
  listMakersWithWorkload,
} from '@/lib/queries';
import { createMakerSchema } from '@/lib/validation';

export async function GET(request: Request) {
  await connection();
  try {
    const { searchParams } = new URL(request.url);
    const workload = searchParams.get('workload') === '1';
    const makers = workload ? await listMakersWithWorkload() : await listMakers();
    return NextResponse.json({ makers });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createMakerSchema.parse(body);
    const maker = await createMaker(parsed);

    revalidatePath('/shop/makers');
    revalidatePath('/shop/orders');
    revalidatePath('/shop/orders/new');

    return NextResponse.json({ maker }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
