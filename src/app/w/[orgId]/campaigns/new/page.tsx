import { NewCampaignPage } from "@/features/campaigns";

/** SCR-ORG-097 New campaign (FE-CAMP-001). */
export default async function OrgNewCampaign({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <NewCampaignPage orgId={orgId} />;
}
