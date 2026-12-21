import { Suspense } from "react";
import { FindListingsPage } from "@/features/listing-search";

/** SCR-ORG-068 Find listings for a client (FE-AI-003). */
export default async function OrgFindListings({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    // useSearchParams needs a Suspense boundary.
    <Suspense>
      <FindListingsPage orgId={orgId} />
    </Suspense>
  );
}
