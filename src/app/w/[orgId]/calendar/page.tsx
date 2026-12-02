import { Suspense } from "react";
import { CalendarPage } from "@/features/calendar";

/** SCR-ORG-040 Calendar (FE-CAL-001). */
export default async function OrgCalendar({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    // useSearchParams needs a Suspense boundary.
    <Suspense>
      <CalendarPage orgId={orgId} />
    </Suspense>
  );
}
