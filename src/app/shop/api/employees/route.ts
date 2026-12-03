import { revalidatePath } from 'next/cache';
import { NextResponse, connection } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-response';
import { createEmployee, listEmployees } from '@/lib/queries';
import { getStaffSession } from '@/lib/session';
import { createEmployeeSchema } from '@/lib/validation';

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

export async function GET() {
  await connection();
  try {
    await requireOwnerSession();
    const employees = await listEmployees();
    return NextResponse.json({ employees });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireOwnerSession();
    const body = await request.json();
    const parsed = createEmployeeSchema.parse(body);
    const employee = await createEmployee(parsed);

    revalidatePath('/shop/employees');
    revalidatePath('/shop/inquiries');

    return NextResponse.json({ employee }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
