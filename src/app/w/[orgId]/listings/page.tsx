import { Suspense } from "react";
import { ListingsPage } from "@/features/listings";

/** SCR-ORG-060 Listings (FE-PROP-002). */
export default async function OrgListings({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    // useSearchParams needs a Suspense boundary.
    <Suspense>
      <ListingsPage orgId={orgId} />
    </Suspense>
  );
}
