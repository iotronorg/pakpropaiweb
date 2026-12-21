import { redirect } from "next/navigation";

/** Moved to /admin/system/config (FE-ADMIN-007). */
export default function AdminSetup() {
  redirect("/admin/system/config");
}
