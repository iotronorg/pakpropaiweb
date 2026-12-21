"use client";

/**
 * SCR-ADM-047 Notifications (FE-ADMIN-019): the console's own notification centre — the same
 * list as SCR-ORG-004 (`notifications/` is per person, not per organization) with the console's
 * links: "Moderation overdue" opens the moderation queue for moderators, `/w` paths open only in
 * the person's own workspaces. Ops and security alerts carry no path and stay plain rows.
 * Replaces the legacy `NotificationsInbox` (English only, delivery status shown as if in-app).
 */
import { NotificationCenter, useConsoleLinks } from "@/features/notifications";

export function NotificationsAdminPage() {
  return <NotificationCenter linkFor={useConsoleLinks()} variant="console" />;
}
