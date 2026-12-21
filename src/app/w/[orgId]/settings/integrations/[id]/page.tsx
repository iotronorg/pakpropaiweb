import { IntegrationDetailPage } from "@/features/settings";

/** SCR-ORG-108 Integration detail (FE-ORG-P3). */
export default async function OrgSettingsIntegration({ params }: { params: Promise<{ orgId: string; id: string }> }) {
  const { orgId, id } = await params;
  return <IntegrationDetailPage orgId={orgId} id={id} />;
}
