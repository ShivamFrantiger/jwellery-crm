import { NextResponse } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-response';
import { connectDB } from '@/lib/db';
import { normalizePhone } from '@/lib/pricing';
import { setEmployeeSession } from '@/lib/session';
import { Employee } from '@/models';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawPhone = typeof body?.phone === 'string' ? body.phone : '';
    const phone = normalizePhone(rawPhone);

    if (phone.replace(/^\+/, '').length < 6) {
      throw new AppError(
        'Enter a valid phone number (at least 6 digits).',
        400,
        'INVALID_PHONE'
      );
    }

    await connectDB();
    const employee = await Employee.findOne({ phone }).lean();

    if (!employee) {
      throw new AppError(
        'No registered employee found with this phone number.',
        404,
        'EMPLOYEE_NOT_FOUND'
      );
    }

    if (!employee.is_active) {
      throw new AppError(
        'This employee account is deactivated. Contact the shop owner.',
        403,
        'EMPLOYEE_INACTIVE'
      );
    }

    await setEmployeeSession({
      employeeId: String(employee._id),
      name: String(employee.name),
      phone: String(employee.phone),
    });

    return NextResponse.json({
      ok: true,
      employee: {
        id: String(employee._id),
        name: String(employee.name),
        phone: String(employee.phone),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
