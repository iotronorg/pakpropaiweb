import { Suspense } from "react";
import { NewListingPage } from "@/features/listings";

/** SCR-ORG-061 New listing wizard (FE-PROP-003); `?draft=` resumes a draft. */
export default async function OrgNewListing({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    <Suspense>
      <NewListingPage orgId={orgId} />
    </Suspense>
  );
}
