import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { deleteCatalogItem, updateCatalogItem } from '@/lib/queries';
import { updateCatalogItemSchema } from '@/lib/validation';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateCatalogItemSchema.parse(body);
    const item = await updateCatalogItem(id, parsed);
    if (!item) {
      return NextResponse.json(
        { error: 'Catalogue item not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    revalidatePath('/shop/catalogue');
    revalidatePath('/user/catalogue');
    revalidatePath('/shop/orders/new');

    return NextResponse.json({ item });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const deleted = await deleteCatalogItem(id);
    if (!deleted) {
      return NextResponse.json(
        { error: 'Catalogue item not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    revalidatePath('/shop/catalogue');
    revalidatePath('/user/catalogue');
    revalidatePath('/shop/orders/new');

    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
