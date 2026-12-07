import { Suspense } from "react";
import { LinkResolverPage } from "@/features/links";

/** SCR-PUB-010 link resolver: `/viewings/{id}/feedback` (FE-PUB-001). Professional side; the consumer's feedback form is FE-PUB-003. */
export default async function ViewingFeedbackLink({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <LinkResolverPage kind="appointment" id={id} />
    </Suspense>
  );
}
