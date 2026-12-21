import { Suspense } from "react";
import { LinkResolverPage } from "@/features/links";

/** SCR-PUB-010 link resolver: `/appointments/{id}` (FE-PUB-001). */
export default async function AppointmentLink({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <LinkResolverPage kind="appointment" id={id} />
    </Suspense>
  );
}
