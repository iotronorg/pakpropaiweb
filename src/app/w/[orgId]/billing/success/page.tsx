import { Suspense } from "react";
import { CheckoutResultPage } from "@/features/billing";

/** SCR-ORG-112 Checkout result (FE-BILL-003): Stripe returns here with ?plan=. Suspense: useSearchParams. */
export default async function OrgBillingSuccess({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    <Suspense>
      <CheckoutResultPage orgId={orgId} />
    </Suspense>
  );
}
