import { Suspense } from 'react';
import {
  EmployeeIdentity,
  EmployeeIdentityFallback,
} from '@/components/EmployeeIdentity';
import { EmployeeShell } from '@/components/EmployeeShell';

export default function EmployeeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <EmployeeShell
      identitySlot={
        <Suspense fallback={<EmployeeIdentityFallback />}>
          <EmployeeIdentity />
        </Suspense>
      }
    >
      {children}
    </EmployeeShell>
  );
}
