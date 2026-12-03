import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-response';
import { deleteEmployee, updateEmployee } from '@/lib/queries';
import { getStaffSession } from '@/lib/session';
import { updateEmployeeSchema } from '@/lib/validation';

async function requireOwnerSession() {
  const session = await getStaffSession();
  if (!session) {
    throw new AppError('Not authenticated', 401, 'UNAUTHENTICATED');
  }
  if (session.role !== 'admin') {
    throw new AppError(
      'Forbidden: Shop owner access required',
      403,
      'FORBIDDEN'
    );
  }
  return session;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireOwnerSession();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateEmployeeSchema.parse(body);
    const employee = await updateEmployee(id, parsed);
    if (!employee) {
      return NextResponse.json(
        { error: 'Employee not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    revalidatePath('/shop/employees');
    revalidatePath('/shop/inquiries');

    return NextResponse.json({ employee });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireOwnerSession();
    const { id } = await context.params;
    const deleted = await deleteEmployee(id);
    if (!deleted) {
      return NextResponse.json(
        { error: 'Employee not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    revalidatePath('/shop/employees');
    revalidatePath('/shop/inquiries');

    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
