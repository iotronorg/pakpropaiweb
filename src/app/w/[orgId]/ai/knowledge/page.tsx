import { KnowledgePage } from "@/features/knowledge";

/** SCR-ORG-121 Knowledge base (FE-AI-002). */
export default async function OrgKnowledge({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <KnowledgePage orgId={orgId} />;
}
