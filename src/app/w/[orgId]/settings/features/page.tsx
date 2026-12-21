import { FeaturesPage } from "@/features/settings";

/** SCR-ORG-104 Features (FE-ORG-002). */
export default async function OrgSettingsFeaturesPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <FeaturesPage orgId={orgId} />;
}
