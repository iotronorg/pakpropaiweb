import { Suspense } from "react";
import { CompareListingsPage } from "@/features/listing-compare";

/** SCR-ORG-067 Compare listings (FE-AI-004). */
export default async function OrgCompareListings({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    // useSearchParams needs a Suspense boundary.
    <Suspense>
      <CompareListingsPage orgId={orgId} />
    </Suspense>
  );
}
