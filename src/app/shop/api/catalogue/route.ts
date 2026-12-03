import { revalidatePath } from 'next/cache';
import { NextResponse, connection } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { createCatalogItem, listCatalogItems } from '@/lib/queries';
import { createCatalogItemSchema } from '@/lib/validation';

export async function GET(request: Request) {
  await connection();
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') ?? undefined;
    const search = searchParams.get('search') ?? undefined;
    const items = await listCatalogItems({ type, search });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createCatalogItemSchema.parse(body);
    const item = await createCatalogItem(parsed);

    revalidatePath('/shop/catalogue');
    revalidatePath('/user/catalogue');
    revalidatePath('/shop/orders/new');

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
