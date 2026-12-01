/**
 * Query key conventions (FRONTEND_ARCHITECTURE §7.4, ROLE_AND_PERMISSION_MATRIX §7.2).
 * WS-ORG keys always start with ['org', orgId] so switching orgs can never show
 * another org's cached data, and one org's cache can be dropped at once.
 */
import type { WorkspaceOrgId } from "@/lib/session/types";

export const orgKey = (orgId: WorkspaceOrgId, ...parts: unknown[]) => ["org", orgId, ...parts] as const;
export const adminKey = (...parts: unknown[]) => ["admin", ...parts] as const;
export const modKey = (...parts: unknown[]) => ["mod", ...parts] as const;
export const meKey = (...parts: unknown[]) => ["me", ...parts] as const;
