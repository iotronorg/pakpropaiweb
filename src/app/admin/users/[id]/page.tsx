import { UserDetailPage } from "@/features/admin";

/** SCR-ADM-003 Account (FE-ADMIN-002). */
export default async function AdminUser({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <UserDetailPage id={id} />;
}
