import { HomeDashboard } from "@/features/home";

/** SCR-ORG-001 Home (FE-ORG-001). */
export default async function OrgWorkspaceHome({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <HomeDashboard orgId={orgId} />;
}
