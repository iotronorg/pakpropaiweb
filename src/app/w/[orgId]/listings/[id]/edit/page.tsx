import { EditListingPage } from "@/features/listings";

/** SCR-ORG-063 Edit listing (FE-PROP-003). */
export default async function OrgEditListing({ params }: { params: Promise<{ orgId: string; id: string }> }) {
  const { orgId, id } = await params;
  return <EditListingPage orgId={orgId} listingId={id} />;
}
