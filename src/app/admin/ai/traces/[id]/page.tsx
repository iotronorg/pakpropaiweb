import { notFound } from "next/navigation";
import { AiTraceDetailPage } from "@/features/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** SCR-ADM-021 One AI turn (FE-ADMIN-005). Trace ids are UUIDs. */
export default async function AdminAiTrace({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return <AiTraceDetailPage id={id} />;
}
