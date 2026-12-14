import { redirect } from "next/navigation";
import { trailAddress } from "@/features/admin/audit-address";

/** SCR-ADM-040 System log: the audit trail has its entries and filters (KI-123), so old links go there. */
export default async function AdminAuditLog({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  redirect(trailAddress(await searchParams));
}
