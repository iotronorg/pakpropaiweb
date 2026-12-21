import { Suspense } from "react";
import { CampaignsPage } from "@/features/campaigns";

/** SCR-ORG-096 Campaigns (FE-CAMP-001); `?status=` filters. */
export default async function OrgCampaigns({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    <Suspense>
      <CampaignsPage orgId={orgId} />
    </Suspense>
  );
}
