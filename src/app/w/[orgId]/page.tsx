import { WorkspacePreview } from "@/features/workspace";

export default async function OrgWorkspaceHome({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <WorkspacePreview orgId={orgId} />;
}
