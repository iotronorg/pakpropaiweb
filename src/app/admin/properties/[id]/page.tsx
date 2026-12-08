import { notFound } from "next/navigation";
import { ListingAdminDetailPage } from "@/features/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** SCR-ADM-011 Listing (FE-ADMIN-004). Listing ids are UUIDs. */
export default async function AdminListing({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return <ListingAdminDetailPage id={id} />;
}
