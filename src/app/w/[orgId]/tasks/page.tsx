import { Suspense } from "react";
import { TasksPage } from "@/features/tasks";

/** SCR-ORG-015 Tasks (FE-CRM-004). */
export default async function OrgTasks({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    // useSearchParams needs a Suspense boundary.
    <Suspense>
      <TasksPage orgId={orgId} />
    </Suspense>
  );
}
