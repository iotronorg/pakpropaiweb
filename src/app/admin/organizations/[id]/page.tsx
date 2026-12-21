import { OrganizationDetailPage } from "@/features/admin";

/** SCR-ADM-007 Organization (FE-ADMIN-003). */
export default async function AdminOrganization({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrganizationDetailPage id={id} />;
}
