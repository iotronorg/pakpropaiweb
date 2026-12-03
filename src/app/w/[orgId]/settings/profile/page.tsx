import { OrgProfilePage } from "@/features/settings";

/** SCR-ORG-100 Organization profile + SCR-ORG-105 licence (FE-ORG-002). */
export default async function OrgSettingsOrgProfilePage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <OrgProfilePage orgId={orgId} />;
}
