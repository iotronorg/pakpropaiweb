import { AIProviderPage } from "@/features/settings";

/** SCR-ORG-109 AI provider — which AI answers for the organization, with its own key (backend ADR-115). */
export default async function OrgSettingsAIProvider({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <AIProviderPage orgId={orgId} />;
}
