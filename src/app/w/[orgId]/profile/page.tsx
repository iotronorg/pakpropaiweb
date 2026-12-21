import { AgentProfilePage } from "@/features/agent-profile";

/** SCR-ORG-005 My agent profile (FE-ORG-007). */
export default async function OrgAgentProfile({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <AgentProfilePage orgId={orgId} />;
}
