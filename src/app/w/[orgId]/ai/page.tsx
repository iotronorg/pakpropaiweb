import { AiAssistantPage } from "@/features/analytics";

/** SCR-ORG-120 AI assistant (FE-ANL-004); SCR-ORG-083's figures are on it too. */
export default async function OrgAiAssistant({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <AiAssistantPage orgId={orgId} />;
}
