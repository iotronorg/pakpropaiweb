import type { Metadata } from "next";
import { Suspense } from "react";
import { SavedSearchPage } from "@/features/consumer";

/** `/saved-searches/{id}[?stop=token]` (SCR-PUB-014). The stop token must not leak through the Referer. */
export const metadata: Metadata = { referrer: "no-referrer", robots: { index: false, follow: false } };

export default async function SavedSearchRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <SavedSearchPage id={id} />
    </Suspense>
  );
}
