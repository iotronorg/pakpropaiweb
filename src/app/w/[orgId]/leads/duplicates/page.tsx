import { DuplicatesPage } from "@/features/leads";

/** SCR-ORG-014 Duplicate leads (FE-CRM-018). */
export default async function OrgLeadDuplicates({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <DuplicatesPage orgId={orgId} />;
}
