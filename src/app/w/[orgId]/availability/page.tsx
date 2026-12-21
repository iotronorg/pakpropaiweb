import { AvailabilityPage } from "@/features/availability";

/** SCR-ORG-041 Viewing hours (FE-CAL-002). */
export default async function OrgAvailability({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <AvailabilityPage orgId={orgId} />;
}
