import { NextResponse, type NextRequest } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  CUSTOMER_SESSION_COOKIE,
  EMPLOYEE_SESSION_COOKIE,
  type AdminSessionPayload,
  type EmployeeSessionPayload,
  verifySession,
} from '@/lib/session';

const PUBLIC_PORTAL_PATHS = ['/user/login'];
const PUBLIC_PORTAL_API_PATHS = ['/user/api/auth'];
const PUBLIC_ADMIN_PATHS = ['/shop/login'];
const PUBLIC_ADMIN_API_PATHS = ['/shop/api/auth'];
const PUBLIC_EMPLOYEE_PATHS = ['/employee/login'];
const PUBLIC_EMPLOYEE_API_PATHS = ['/employee/api/auth'];

function isUnderAny(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isPortalApi = pathname.startsWith('/user/api');
  const isPortalArea = pathname.startsWith('/user') && !isPortalApi;
  const isAdminApi = pathname.startsWith('/shop/api');
  const isAdminArea =
    (pathname === '/shop' || pathname.startsWith('/shop/')) && !isAdminApi;
  const isEmployeeApi = pathname.startsWith('/employee/api');
  const isEmployeeArea =
    (pathname === '/employee' || pathname.startsWith('/employee/')) &&
    !isEmployeeApi;

  if (isPortalArea && !isUnderAny(pathname, PUBLIC_PORTAL_PATHS)) {
    const token = request.cookies.get(CUSTOMER_SESSION_COOKIE)?.value;
    const session = await verifySession(token);
    if (!session) {
      const url = new URL('/user/login', request.url);
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (isPortalApi && !isUnderAny(pathname, PUBLIC_PORTAL_API_PATHS)) {
    const token = request.cookies.get(CUSTOMER_SESSION_COOKIE)?.value;
    const session = await verifySession(token);
    if (!session) {
      return NextResponse.json(
        { error: 'Not authenticated', code: 'UNAUTHENTICATED' },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  if (isEmployeeApi && !isUnderAny(pathname, PUBLIC_EMPLOYEE_API_PATHS)) {
    const token = request.cookies.get(EMPLOYEE_SESSION_COOKIE)?.value;
    const session = await verifySession<EmployeeSessionPayload>(token);
    if (!session || session.role !== 'employee' || !session.employeeId) {
      return NextResponse.json(
        { error: 'Not authenticated', code: 'UNAUTHENTICATED' },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  if (isEmployeeArea && !isUnderAny(pathname, PUBLIC_EMPLOYEE_PATHS)) {
    const token = request.cookies.get(EMPLOYEE_SESSION_COOKIE)?.value;
    const session = await verifySession<EmployeeSessionPayload>(token);
    if (!session || session.role !== 'employee' || !session.employeeId) {
      const url = new URL('/employee/login', request.url);
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (isAdminApi && !isUnderAny(pathname, PUBLIC_ADMIN_API_PATHS)) {
    const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    const session = await verifySession<AdminSessionPayload>(token);
    if (!session || session.role !== 'admin') {
      return NextResponse.json(
        { error: 'Not authenticated', code: 'UNAUTHENTICATED' },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  if (isAdminArea && !isUnderAny(pathname, PUBLIC_ADMIN_PATHS)) {
    const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    const session = await verifySession<AdminSessionPayload>(token);
    if (!session || session.role !== 'admin') {
      const url = new URL('/shop/login', request.url);
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/',
    '/shop',
    '/shop/:path*',
    '/employee',
    '/employee/:path*',
    '/user/:path*',
  ],
};
