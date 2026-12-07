import { Suspense } from "react";
import { ThreadEntry } from "@/features/consumer";

/**
 * `/threads/{id}`: the consumer's enquiry thread (SCR-PUB-015, FE-PUB-004); for a responder or anyone
 * else the link resolver opens it in their workspace inbox (SCR-PUB-010, FE-PUB-001).
 */
export default async function ThreadRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <ThreadEntry id={id} />
    </Suspense>
  );
}
