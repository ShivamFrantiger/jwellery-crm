import { connection } from 'next/server';
import { connectDB, isDatabaseConfigured } from '@/lib/db';
import { Customer } from '@/models';
import { getCustomerSession } from '@/lib/session';

export async function PortalIdentity() {
  await connection();
  const session = await getCustomerSession();

  let name = 'Client';
  if (session && isDatabaseConfigured()) {
    await connectDB();
    const customer = await Customer.findById(session.customerId).lean();
    if (customer) {
      name = customer.name;
    }
  }

  return (
    <span className="text-sm text-stone-600">
      Hi, <span className="font-medium text-stone-900">{name}</span>
    </span>
  );
}

export function PortalIdentityFallback() {
  return <span className="text-sm text-stone-600">Welcome</span>;
}
