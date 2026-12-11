import { InvoicesPage } from "@/features/billing";

/** SCR-ORG-111 Invoices (FE-BILL-002). */
export default async function OrgBillingInvoices({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <InvoicesPage orgId={orgId} />;
}
