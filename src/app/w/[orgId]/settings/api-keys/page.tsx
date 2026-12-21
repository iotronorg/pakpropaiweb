import { ApiKeysPage } from "@/features/settings";

/** SCR-ORG-107 API keys (FE-ORG-P3). */
export default async function OrgSettingsApiKeys({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <ApiKeysPage orgId={orgId} />;
}
