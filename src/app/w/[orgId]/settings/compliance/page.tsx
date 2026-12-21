import { Suspense } from "react";
import { OrgCompliancePage } from "@/features/settings";

/** SCR-ORG-903 Compliance (FE-ORG-P3); `?tab=` picks screenings, privacy or erasure. */
export default async function OrgSettingsCompliance({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    <Suspense>
      <OrgCompliancePage orgId={orgId} />
    </Suspense>
  );
}
