import { PipelinePage } from "@/features/pipeline";

/** SCR-ORG-030 Pipeline board (FE-CRM-003). */
export default async function OrgPipeline({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <PipelinePage orgId={orgId} />;
}
