"use client";

/** The notification centre inside `/moderation` (UX-AUD-071): overdue items open the queue. */
import { NotificationCenter, useConsoleLinks } from "@/features/notifications";

export function ModerationNotificationsPage() {
  return <NotificationCenter linkFor={useConsoleLinks()} variant="moderation" />;
}
