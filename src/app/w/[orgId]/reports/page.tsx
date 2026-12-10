import { ReportsPage } from "@/features/analytics";

/** SCR-ORG-084 Reports (FE-ANL-005). */
export default async function OrgReports({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <ReportsPage orgId={orgId} />;
}
