import { ExportPage } from "@/features/account/ExportPage";

/** SCR-ACC-010 Export status (FE-ACC-001). */
export default async function AccountExportPage({ params }: { params: Promise<{ id: string }> }) {
  return <ExportPage id={(await params).id} />;
}
