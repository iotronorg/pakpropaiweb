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
