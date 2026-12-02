import { Suspense } from "react";
import { LeadsPage } from "@/features/leads";

/** SCR-ORG-010 Leads (FE-CRM-001). */
export default async function OrgLeads({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    // The list state lives in the search params.
    <Suspense>
      <LeadsPage orgId={orgId} />
    </Suspense>
  );
}
