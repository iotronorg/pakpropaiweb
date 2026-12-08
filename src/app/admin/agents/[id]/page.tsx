import { notFound } from "next/navigation";
import { AgentDetailPage } from "@/features/admin";

/** SCR-ADM-009 Agent (FE-ADMIN-003). Agent ids are numbers. */
export default async function AdminAgent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) notFound();
  return <AgentDetailPage id={Number(id)} />;
}
