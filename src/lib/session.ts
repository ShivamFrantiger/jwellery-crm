import { cookies } from 'next/headers';

const CUSTOMER_COOKIE = 'customer_session';
const ADMIN_COOKIE = 'admin_session';
const EMPLOYEE_COOKIE = 'employee_session';
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export interface CustomerSessionPayload {
  customerId: string;
  phone: string;
}

export interface EmployeeSessionPayload {
  role: 'employee';
  employeeId: string;
  name: string;
  phone: string;
}

export type StaffSessionPayload =
  | { role: 'admin' }
  | EmployeeSessionPayload;

export type AdminSessionPayload = { role: 'admin' };

function getSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret) {
    throw new Error(
      'SESSION_SECRET is not configured. Add it to your .env.local file.'
    );
  }
  return secret;
}

function base64UrlEncode(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64url');
}

function base64UrlEncodeString(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function base64UrlDecodeToString(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

async function hmacSign(payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(getSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(payload)
  );
  return base64UrlEncode(new Uint8Array(signature));
}

export async function signSession(payload: unknown): Promise<string> {
  const encoded = base64UrlEncodeString(JSON.stringify(payload));
  const signature = await hmacSign(encoded);
  return `${encoded}.${signature}`;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

export async function verifySession<T>(
  token: string | undefined | null
): Promise<T | null> {
  if (!token) return null;
  const [encoded, signature] = token.split('.');
  if (!encoded || !signature) return null;

  const expectedSignature = await hmacSign(encoded);
  if (!timingSafeEqualStr(signature, expectedSignature)) {
    return null;
  }

  try {
    return JSON.parse(base64UrlDecodeToString(encoded)) as T;
  } catch {
    return null;
  }
}

export async function setCustomerSession(
  payload: CustomerSessionPayload
): Promise<void> {
  const store = await cookies();
  store.set(CUSTOMER_COOKIE, await signSession(payload), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function setAdminSession(): Promise<void> {
  const store = await cookies();
  const payload: AdminSessionPayload = { role: 'admin' };
  const token = await signSession(payload);
  store.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function setEmployeeSession(employee: {
  employeeId: string;
  name: string;
  phone: string;
}): Promise<void> {
  const store = await cookies();
  const payload: EmployeeSessionPayload = {
    role: 'employee',
    employeeId: employee.employeeId,
    name: employee.name,
    phone: employee.phone,
  };
  const token = await signSession(payload);
  store.set(EMPLOYEE_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function clearCustomerSession(): Promise<void> {
  const store = await cookies();
  store.delete(CUSTOMER_COOKIE);
}

export async function clearAdminSession(): Promise<void> {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
}

export async function clearEmployeeSession(): Promise<void> {
  const store = await cookies();
  store.delete(EMPLOYEE_COOKIE);
}

export async function getCustomerSession(): Promise<CustomerSessionPayload | null> {
  const store = await cookies();
  return verifySession<CustomerSessionPayload>(
    store.get(CUSTOMER_COOKIE)?.value
  );
}

export async function getEmployeeSession(): Promise<EmployeeSessionPayload | null> {
  const store = await cookies();
  const session = await verifySession<EmployeeSessionPayload>(
    store.get(EMPLOYEE_COOKIE)?.value
  );
  if (!session || session.role !== 'employee' || !session.employeeId) {
    return null;
  }
  return session;
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  const store = await cookies();
  const session = await verifySession<AdminSessionPayload>(
    store.get(ADMIN_COOKIE)?.value
  );
  if (!session || session.role !== 'admin') return null;
  return session;
}

export async function getStaffSession(): Promise<StaffSessionPayload | null> {
  const admin = await getAdminSession();
  if (admin) return admin;
  return getEmployeeSession();
}

export const CUSTOMER_SESSION_COOKIE = CUSTOMER_COOKIE;
export const ADMIN_SESSION_COOKIE = ADMIN_COOKIE;
export const EMPLOYEE_SESSION_COOKIE = EMPLOYEE_COOKIE;
