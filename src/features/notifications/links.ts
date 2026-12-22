/**
 * FE-CRM-007 part 2: where a notification opens (FBG-007).
 *
 * The backend stores a workspace-relative `path` on each row plus `organization_id` when known.
 * The path shapes and their screens are shared with the link resolver (`lib/links`, FE-PUB-001).
 */
import { matchBackendPath, matchListPath, workspaceHref } from "@/lib/links";

export type NotificationTarget = { path?: string | null; organization_id?: string | null };

/** "Moderation overdue" (`notify_overdue`): the moderation queue, for people who can moderate. */
const MODERATION_PATH = /^\/moderation\/?$/;

/**
 * The `/w` URL a notification opens, or null when it has no screen here.
 * The workspace is the notification's organization when it is one of the person's
 * memberships; rows without an organization open in the current workspace; rows from an
 * organization the person no longer belongs to don't link.
 */
export function notificationHref(n: NotificationTarget, currentOrgId: string, memberOrgIds: readonly string[], canModerate = false): string | null {
  if (!n.path) return null;
  if (MODERATION_PATH.test(n.path)) return canModerate ? "/moderation" : null; // a market moderator (UX-AUD-071)
  const page = workspacePage(n.path, memberOrgIds);
  if (page !== undefined) return page;
  const org = n.organization_id ? (memberOrgIds.includes(n.organization_id) ? n.organization_id : null) : currentOrgId;
  if (!org) return null;
  const target = matchBackendPath(n.path);
  return target ? workspaceHref(org, target) : matchListPath(org, n.path);
}

/**
 * A few alerts carry a whole workspace address instead of a workspace-relative one: `ai.budget_alert` sends
 * `/w/{org}/ai` (FBG-131, FE-ANL-004); `report.ready` and `report.failed` send `/w/{org}/reports` (backend
 * session 51, FBG-142; FE-FOUND-025); `billing.payment_failed` sends `/w/{org}/billing` (backend s60, KI-150). It opens only in an organization the person belongs to. `undefined` = not
 * such an address.
 */
const WORKSPACE_PAGES = /^\/w\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/(ai|billing|reports)\/?$/i;
function workspacePage(path: string, memberOrgIds: readonly string[]): string | null | undefined {
  const m = WORKSPACE_PAGES.exec(path);
  if (!m) return undefined;
  const org = memberOrgIds.find((id) => id.toLowerCase() === m[1]!.toLowerCase());
  return org ? `/w/${encodeURIComponent(org)}/${m[2]!.toLowerCase()}` : null;
}

/** A console page address: `/admin` and lower-case path segments only (no query, host or `..`). */
const CONSOLE_PATH = /^\/admin(?:\/[a-z0-9-]+)*\/?$/;

/**
 * FE-ADMIN-019: where a notification opens from the platform console (`/admin/notifications`).
 * "Moderation overdue" (`/moderation`, apps/moderation/services.py `notify_overdue`) opens the moderation
 * queue for people who can moderate. Platform alerts carry a console path since backend session 50
 * (FBG-131: security → `/admin/system/security`, ops → `/admin/system/config` or `/admin/organizations`,
 * erasure failed → `/admin/compliance/privacy`); it opens when `canOpenConsole` says the person may see that
 * page. A `/w` path opens only in an organization the person belongs to (the console never opens another
 * organization's workspace); anything else doesn't link.
 */
export function consoleNotificationHref(
  n: NotificationTarget,
  memberOrgIds: readonly string[],
  canModerate: boolean,
  canOpenConsole: (path: string) => boolean = () => false,
): string | null {
  if (!n.path) return null;
  if (MODERATION_PATH.test(n.path)) return canModerate ? "/moderation" : null;
  if (CONSOLE_PATH.test(n.path)) {
    const path = n.path.length > 6 ? n.path.replace(/\/$/, "") : n.path;
    return canOpenConsole(path) ? path : null;
  }
  const page = workspacePage(n.path, memberOrgIds);
  if (page !== undefined) return page;
  if (!n.organization_id || !memberOrgIds.includes(n.organization_id)) return null;
  const target = matchBackendPath(n.path);
  return target ? workspaceHref(n.organization_id, target) : matchListPath(n.organization_id, n.path);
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

/**
 * Alerts whose text the backend writes in English only (FBG-131): the web shows a translated heading by
 * `event`, and the backend's own title and message below it as the detail.
 */
export const LOCALIZED_EVENTS = ["security.guardrail_violation", "ops.alert", "compliance.erasure_failed", "ai.budget_alert", "compliance.aml_blocked"] as const;
export type LocalizedEvent = (typeof LOCALIZED_EVENTS)[number];
export const isLocalizedEvent = (e: string | null | undefined): e is LocalizedEvent => (LOCALIZED_EVENTS as readonly string[]).includes(e ?? "");
/** The message key of a localized event: `ops.alert` → `ops_alert` (keys hold no dots). */
export const eventKey = (e: LocalizedEvent) => e.replace(/\./g, "_") as `${string}_${string}`;
