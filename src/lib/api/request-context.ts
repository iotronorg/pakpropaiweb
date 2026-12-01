/**
 * Request context shared by the Axios interceptors (FRONTEND_ARCHITECTURE §7.3,
 * ROLE_AND_PERMISSION_MATRIX §7).
 *
 * - Active organization: set by the WS-ORG layout from the `/w/[orgId]` route
 *   (the route is the tenant). `null` in personal mode, WS-ADM, WS-MOD, WS-ACC,
 *   and on every legacy screen — in which case no header is sent and the
 *   backend uses the user's primary membership, exactly as before.
 * - Request id: one per request, so a failure can be quoted to support and
 *   matched in Sentry. Format satisfies the backend check
 *   (8–64 chars of [A-Za-z0-9._-], apps/core/middleware.py).
 */

const ORG_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let activeOrganizationId: string | null = null;

export function setActiveOrganization(orgId: string | null): void {
  if (orgId !== null && !ORG_ID_RE.test(orgId)) {
    throw new Error(`Invalid organization id: ${orgId}`);
  }
  activeOrganizationId = orgId;
}

export function getActiveOrganization(): string | null {
  return activeOrganizationId;
}

export function newRequestId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === "function") return c.randomUUID().replace(/-/g, "");
  let id = "";
  for (let i = 0; i < 32; i++) id += Math.floor(Math.random() * 16).toString(16);
  return id;
}

/** New key per user intent; reuse the same key when retrying that intent (ADR-018). */
export function newIdempotencyKey(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  return `${newRequestId().slice(0, 8)}-${newRequestId().slice(0, 4)}-4${newRequestId().slice(0, 3)}-a${newRequestId().slice(0, 3)}-${newRequestId().slice(0, 12)}`;
}
