import { GoLivePage } from "@/features/onboarding";

/** SCR-ORG-003 go-live checklist (FE-ORG-006). */
export default async function WorkspaceGoLivePage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <GoLivePage orgId={orgId} />;
}
