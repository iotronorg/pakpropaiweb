import { CampaignDetailPage } from "@/features/campaigns";

/** SCR-ORG-098 Campaign detail (FE-CAMP-001). */
export default async function OrgCampaign({ params }: { params: Promise<{ orgId: string; id: string }> }) {
  const { orgId, id } = await params;
  return <CampaignDetailPage orgId={orgId} id={id} />;
}
