import { FunnelPage } from "@/features/analytics";

/** SCR-ORG-081 Funnel (FE-ANL-003). */
export default async function OrgFunnel({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <FunnelPage orgId={orgId} />;
}
