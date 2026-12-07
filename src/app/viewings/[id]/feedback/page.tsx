import { Suspense } from "react";
import { ViewingEntry } from "@/features/consumer";

/** `/viewings/{id}/feedback`: the visitor's feedback form (SCR-PUB-013); professionals → link resolver. */
export default async function ViewingFeedbackRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <ViewingEntry id={id} page="feedback" />
    </Suspense>
  );
}
