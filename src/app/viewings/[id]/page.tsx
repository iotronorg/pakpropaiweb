import { Suspense } from "react";
import { ViewingEntry } from "@/features/consumer";

/**
 * `/viewings/{id}`: the visitor's viewing (SCR-PUB-012, FE-PUB-003); for anyone else the link resolver
 * opens it in their workspace (SCR-PUB-010, FE-PUB-001).
 */
export default async function ViewingRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <ViewingEntry id={id} page="viewing" />
    </Suspense>
  );
}
