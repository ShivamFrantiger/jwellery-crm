import { connection } from 'next/server';
import { getEmployeeSession } from '@/lib/session';

export async function EmployeeIdentity() {
  await connection();
  const session = await getEmployeeSession();

  return (
    <span className="text-sm text-stone-600">
      Staff:{' '}
      <span className="font-medium text-stone-900">
        {session?.name ?? 'Employee'}
      </span>
    </span>
  );
}

export function EmployeeIdentityFallback() {
  return <span className="text-sm text-stone-600">Staff</span>;
}
