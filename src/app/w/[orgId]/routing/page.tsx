import { RoutingPage } from "@/features/routing";

/** SCR-ORG-091 Routing (FE-CRM-006). */
export default async function OrgRouting({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <RoutingPage orgId={orgId} />;
}
