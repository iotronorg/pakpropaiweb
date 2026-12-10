import { PerformancePage } from "@/features/analytics";

/** SCR-ORG-080 Performance (FE-ANL-002). */
export default async function OrgAnalytics({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <PerformancePage orgId={orgId} />;
}
