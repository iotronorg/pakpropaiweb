/**
 * FE-CRM-007 part 2: where a notification opens (FBG-007).
 *
 * The backend stores a workspace-relative `path` on each row plus `organization_id` when known.
 * The path shapes and their screens are shared with the link resolver (`lib/links`, FE-PUB-001).
 */
import { matchBackendPath, workspaceHref } from "@/lib/links";

export type NotificationTarget = { path?: string | null; organization_id?: string | null };

/**
 * The `/w` URL a notification opens, or null when it has no screen here.
 * The workspace is the notification's organization when it is one of the person's
 * memberships; rows without an organization open in the current workspace; rows from an
 * organization the person no longer belongs to don't link.
 */
export function notificationHref(n: NotificationTarget, currentOrgId: string, memberOrgIds: readonly string[]): string | null {
  if (!n.path) return null;
  const org = n.organization_id ? (memberOrgIds.includes(n.organization_id) ? n.organization_id : null) : currentOrgId;
  if (!org) return null;
  const target = matchBackendPath(n.path);
  return target ? workspaceHref(org, target) : null;
}

/**
 * FE-ADMIN-019: where a notification opens from the platform console (`/admin/notifications`).
 * Platform admins get `ops.alert` and security alerts (no path) and "Moderation overdue"
 * (`/moderation`, apps/moderation/services.py `notify_overdue`) — that one opens the moderation
 * queue for people who can moderate. A `/w` path opens only in an organization the person
 * belongs to (the console never opens another organization's workspace); anything else doesn't link.
 */
export function consoleNotificationHref(n: NotificationTarget, memberOrgIds: readonly string[], canModerate: boolean): string | null {
  if (!n.path) return null;
  if (/^\/moderation\/?$/.test(n.path)) return canModerate ? "/moderation" : null;
  if (!n.organization_id || !memberOrgIds.includes(n.organization_id)) return null;
  const target = matchBackendPath(n.path);
  return target ? workspaceHref(n.organization_id, target) : null;
}

/**
 * Notification text is written for WhatsApp (`*bold*`, `_italic_`, `~strike~`, `` `code` ``).
 * On the web the marks are noise: drop them, keep the words. Only marks that open and close
 * around a word are removed, so `snake_case` and lone asterisks stay as written.
 */
export function plainMessage(text: string): string {
  return text
    .replace(/```([\s\S]*?)```/g, "$1")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/(^|[\s(])([*_~])(?=\S)([^\n]*?\S)\2(?=$|[\s).,!?:;])/gm, "$1$3");
}
