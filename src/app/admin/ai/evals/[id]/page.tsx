import { notFound } from "next/navigation";
import { AiEvalDetailPage } from "@/features/admin";

/** SCR-ADM-025 one eval run (FE-ADMIN-015). Run ids are UUIDs (the backend route is `<uuid:pk>`). */
export default async function AdminAiEval({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  return <AiEvalDetailPage id={id.toLowerCase()} />;
}
