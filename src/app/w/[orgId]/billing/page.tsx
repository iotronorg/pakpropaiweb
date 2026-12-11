import { BillingPage } from "@/features/billing";

/** SCR-ORG-110 Billing (FE-BILL-001). */
export default async function OrgBilling({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <BillingPage orgId={orgId} />;
}
