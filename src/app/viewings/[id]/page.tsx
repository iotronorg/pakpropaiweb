import { Suspense } from "react";
import { LinkResolverPage } from "@/features/links";

/** SCR-PUB-010 link resolver: `/viewings/{id}` (FE-PUB-001). Professional side; the consumer's viewing page is FE-PUB-003. */
export default async function ViewingLink({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <LinkResolverPage kind="appointment" id={id} />
    </Suspense>
  );
}
