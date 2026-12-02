import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { deleteMaker, updateMaker } from '@/lib/queries';
import { updateMakerSchema } from '@/lib/validation';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateMakerSchema.parse(body);
    const maker = await updateMaker(id, parsed);
    if (!maker) {
      return NextResponse.json(
        { error: 'Maker not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    revalidatePath('/shop/makers');
    revalidatePath('/shop/orders');
    revalidatePath('/shop/orders/new');
    revalidatePath('/shop');

    return NextResponse.json({ maker });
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
    const deleted = await deleteMaker(id);
    if (!deleted) {
      return NextResponse.json(
        { error: 'Maker not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    revalidatePath('/shop/makers');
    revalidatePath('/shop/orders');
    revalidatePath('/shop/orders/new');

    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
