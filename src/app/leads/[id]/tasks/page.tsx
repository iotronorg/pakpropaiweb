import { Suspense } from "react";
import { LinkResolverPage } from "@/features/links";

/** SCR-PUB-010 link resolver: `/leads/{id}/tasks` (FE-PUB-001). */
export default async function LeadTasksLink({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <LinkResolverPage kind="leadTasks" id={id} />
    </Suspense>
  );
}
