import { Suspense } from "react";
import { InboxPage } from "@/features/inbox";

/** SCR-ORG-020/021 Inbox (FE-WA-001). */
export default async function OrgInbox({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    // useSearchParams needs a Suspense boundary.
    <Suspense>
      <InboxPage orgId={orgId} />
    </Suspense>
  );
}
