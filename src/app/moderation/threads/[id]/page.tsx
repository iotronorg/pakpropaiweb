import { ThreadReviewPage } from "@/features/moderation";

/** SCR-MOD-006 Thread reports — one (global moderators). */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ThreadReviewPage id={id} />;
}
