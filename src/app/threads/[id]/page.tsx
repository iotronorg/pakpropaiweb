import { Suspense } from "react";
import { LinkResolverPage } from "@/features/links";

/** SCR-PUB-010 link resolver: `/threads/{id}` (FE-PUB-001). Responder side; the consumer's thread is FE-PUB-004. */
export default async function ThreadLink({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <LinkResolverPage kind="thread" id={id} />
    </Suspense>
  );
}
