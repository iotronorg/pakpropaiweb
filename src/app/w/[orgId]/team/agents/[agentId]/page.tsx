import { AgentPage } from "@/features/team-agent";

/** SCR-ORG-085 Agent profile & stats (FE-ORG-008). */
export default async function WorkspaceAgentPage({ params }: { params: Promise<{ orgId: string; agentId: string }> }) {
  const { orgId, agentId } = await params;
  return <AgentPage orgId={orgId} agentId={agentId} />;
}
