import { redirect } from "next/navigation";

/**
 * UX-APP-001: a person's own preferences and password live in `/account` (notifications, security,
 * two-step verification) for every role; the admin console header links there. System configuration
 * is `/admin/system/config` in the console menu.
 */
export default function AdminSettings() {
  redirect("/account");
}
