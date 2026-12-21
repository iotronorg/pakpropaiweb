import { notFound } from "next/navigation";
import { ScreeningDetailPage } from "@/features/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** SCR-ADM-030 One screening (FE-ADMIN-006). Screening ids are UUIDs. */
export default async function AdminScreening({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return <ScreeningDetailPage id={id} />;
}
