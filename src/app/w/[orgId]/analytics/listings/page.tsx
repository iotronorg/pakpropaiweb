import { ListingsPerformancePage } from "@/features/analytics";

/** SCR-ORG-082 Listing performance (FE-ANL-003). */
export default async function OrgListingPerformance({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <ListingsPerformancePage orgId={orgId} />;
}
