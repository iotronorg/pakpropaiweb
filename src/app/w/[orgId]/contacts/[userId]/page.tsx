import { Suspense } from "react";
import { ContactPage } from "@/features/contacts";

/** SCR-ORG-051 Contact (FE-CRM-016). */
export default async function OrgContact({ params }: { params: Promise<{ orgId: string; userId: string }> }) {
  const { orgId, userId } = await params;
  return (
    // useTabParam reads the search params.
    <Suspense>
      <ContactPage orgId={orgId} userId={userId} />
    </Suspense>
  );
}
