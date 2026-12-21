import { Suspense } from "react";
import { OffersPage } from "@/features/offers";

/** SCR-ORG-055 Offers, SCR-ORG-056 negotiation drawer (FE-CRM-017). */
export default async function OrgOffers({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    // useSearchParams needs a Suspense boundary.
    <Suspense>
      <OffersPage orgId={orgId} />
    </Suspense>
  );
}
