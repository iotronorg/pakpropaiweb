import { SettingsPage } from "@/features/settings";

/** Settings hub (SCR-ORG-100 entry; FE-ORG-003). */
export default async function OrgSettings({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <SettingsPage orgId={orgId} />;
}
