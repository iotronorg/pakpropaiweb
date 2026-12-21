import { redirect } from "next/navigation";

/** Merged into Platform admins (FE-ADMIN-002): roles are granted there and on each admin account. */
export default function PlatformRoles() {
  redirect("/admin/admins");
}
