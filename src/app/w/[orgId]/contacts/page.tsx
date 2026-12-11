import { Suspense } from "react";
import { ContactsPage } from "@/features/contacts";

/** SCR-ORG-050 Contacts (FE-CRM-015). */
export default async function OrgContacts({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    // The list state lives in the search params.
    <Suspense>
      <ContactsPage orgId={orgId} />
    </Suspense>
  );
}
