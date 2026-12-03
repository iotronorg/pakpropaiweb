import { BrandingPage } from "@/features/settings";

/** SCR-ORG-101 Branding (FE-ORG-002). */
export default async function OrgSettingsBrandingPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <BrandingPage orgId={orgId} />;
}
