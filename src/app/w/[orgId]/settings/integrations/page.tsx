import { Suspense } from "react";
import { IntegrationsPage } from "@/features/settings";

/** SCR-ORG-108 Integrations (FE-ORG-P3); `?tab=conflicts` opens the conflicts. */
export default async function OrgSettingsIntegrations({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    <Suspense>
      <IntegrationsPage orgId={orgId} />
    </Suspense>
  );
}
