import { notFound } from "next/navigation";
import { VerificationReviewPage } from "@/features/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** SCR-ADM-013 Verification review (FE-ADMIN-004). Request ids are UUIDs. */
export default async function AdminVerificationReview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return <VerificationReviewPage id={id} />;
}
