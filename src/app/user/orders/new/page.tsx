import { CustomerOrderForm } from '@/components/CustomerOrderForm';

export default function NewPortalOrderPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Request a Custom Jewelry Order
        </h1>
        <p className="mt-0.5 text-sm text-stone-600">
          Describe the pieces you&apos;d like made. The shop will review your
          request, set pricing, and confirm it.
        </p>
      </div>
      <CustomerOrderForm />
    </div>
  );
}
