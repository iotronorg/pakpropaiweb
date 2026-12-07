import { DuplicateDetailPage } from "@/features/moderation";

/** SCR-MOD-005 Duplicate clusters — one (global moderators). */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DuplicateDetailPage id={id} />;
}
