import { notFound } from "next/navigation";
import { DocumentDetailPage } from "@/features/admin";

/** SCR-ADM-014 one document read by OCR (FE-ADMIN-013). Scan ids are positive integers. */
export default async function AdminVerificationDocument({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id)) notFound();
  return <DocumentDetailPage id={Number(id)} />;
}
