import { SetupGuidePage } from "@/features/onboarding";

/** SCR-ORG-002 setup guide (FE-ORG-006). */
export default async function WorkspaceOnboardingPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <SetupGuidePage orgId={orgId} />;
}
