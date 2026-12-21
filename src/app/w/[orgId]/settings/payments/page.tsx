import { PaymentsPage } from "@/features/settings";

/** SCR-ORG-106 Payments — deal-lock gateway (FE-ORG-P3); offered only while deal lock is on. */
export default async function OrgSettingsPayments({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <PaymentsPage orgId={orgId} />;
}
