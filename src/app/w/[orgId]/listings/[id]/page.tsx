import { ListingDetailPage } from "@/features/listings";

/** SCR-ORG-062 Listing detail (FE-PROP-006 status changes). */
export default async function OrgListingDetail({ params }: { params: Promise<{ orgId: string; id: string }> }) {
  const { orgId, id } = await params;
  return <ListingDetailPage orgId={orgId} listingId={id} />;
}
