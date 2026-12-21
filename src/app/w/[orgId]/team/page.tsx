import { TeamPage } from "@/features/team";

/** SCR-ORG-090…094 Team (FE-ORG-004). */
export default async function WorkspaceTeamPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <TeamPage orgId={orgId} />;
}
