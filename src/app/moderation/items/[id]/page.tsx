import { Suspense } from "react";
import { ItemReviewPage } from "@/features/moderation";

/** SCR-MOD-003 Item review. */
export default async function ModerationItem({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <ItemReviewPage id={id} />
    </Suspense>
  );
}
