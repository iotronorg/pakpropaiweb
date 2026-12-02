import { Suspense } from "react";
import { LeadDetailPage } from "@/features/leads";

/** SCR-ORG-011 Lead detail (FE-CRM-002). */
export default async function OrgLead({ params }: { params: Promise<{ orgId: string; leadId: string }> }) {
  const { orgId, leadId } = await params;
  return (
    // useTabParam reads the search params.
    <Suspense>
      <LeadDetailPage orgId={orgId} leadId={leadId} />
    </Suspense>
  );
}
