import { NextResponse } from 'next/server';
import { handleApiError, AppError } from '@/lib/api-response';
import { setAdminSession } from '@/lib/session';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const password = typeof body?.password === 'string' ? body.password : '';
    const expected = process.env.ADMIN_PASSWORD;

    if (!expected) {
      throw new AppError(
        'ADMIN_PASSWORD is not configured on the server.',
        503,
        'ADMIN_NOT_CONFIGURED'
      );
    }

    if (!password || password !== expected) {
      throw new AppError('Incorrect password', 401, 'INVALID_PASSWORD');
    }

    await setAdminSession();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
