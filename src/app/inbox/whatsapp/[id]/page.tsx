import { Suspense } from "react";
import { LinkResolverPage } from "@/features/links";

/** SCR-PUB-010 link resolver: `/inbox/whatsapp/{id}` (FE-PUB-001). */
export default async function ConversationLink({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <LinkResolverPage kind="conversation" id={id} />
    </Suspense>
  );
}
