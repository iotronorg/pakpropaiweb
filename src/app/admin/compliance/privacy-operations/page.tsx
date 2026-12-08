import { redirect } from "next/navigation";

/** Moved to /admin/compliance/privacy (FE-ADMIN-006, the screen inventory's address). */
export default function PrivacyOperations() {
  redirect("/admin/compliance/privacy");
}
