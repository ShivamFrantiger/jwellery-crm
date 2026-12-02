import { Suspense } from 'react';
import { PortalShell } from '@/components/PortalShell';
import { PortalIdentity, PortalIdentityFallback } from '@/components/PortalIdentity';

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PortalShell
      identitySlot={
        <Suspense fallback={<PortalIdentityFallback />}>
          <PortalIdentity />
        </Suspense>
      }
    >
      {children}
    </PortalShell>
  );
}
