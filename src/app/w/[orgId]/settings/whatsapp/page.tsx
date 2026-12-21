import { WhatsAppSettingsPage } from "@/features/settings";

/** SCR-ORG-102 WhatsApp settings (FE-ORG-003). */
export default async function OrgWhatsAppSettings({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <WhatsAppSettingsPage orgId={orgId} />;
}
