/**
 * FE-ADMIN-002 platform user management (SCR-ADM-002…005). Generated client; no organization header.
 * Checked in pakpropai@c045d69 (`apps/users/views.py` UserListView, `apps/users/admin_views.py`):
 *
 *   GET    auth/users/?role&search            every match at once (not paged, FBG-106), newest first
 *   POST   auth/users/ {phone, name, email, role}            201 → the account
 *   GET    auth/users/{id}/                   + platform_role, mfa_enabled, is_phone_verified, memberships
 *   PATCH  auth/users/{id}/ {name, email} or {is_active: true}   (no audit for is_active, FBG-107)
 *   POST   auth/users/{id}/deactivate/ {reason}    super/ops; ends sessions; audited; not yourself
 *   POST   auth/users/{id}/mfa-reset/ {reason}     super/ops; 409 users.mfa_not_enabled
 *   PATCH  auth/users/{id}/platform-role/ {platform_role|null, reason}   super admins; not yourself;
 *          admin accounts only; changing or removing a role ends that person's sessions
 *
 * The backend lets every admin who may read users also create, edit and delete them (FBG-107); the
 * console offers writes to `admin.users.write` only and never offers the hard delete.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  authUsersCreate,
  authUsersDeactivateCreate,
  authUsersList,
  authUsersMfaResetCreate,
  authUsersPartialUpdate,
  authUsersPlatformRolePartialUpdate,
  authUsersRetrieve,
} from "@/lib/api/generated/endpoints/auth/auth";
import type { UserAdminDetail } from "@/lib/api/generated/model/userAdminDetail";
import type { UserCreateRequest } from "@/lib/api/generated/model/userCreateRequest";
import type { UserList } from "@/lib/api/generated/model/userList";
import type { AccountType, PlatformRole } from "@/lib/session/types";

export type { UserAdminDetail, UserList };

export const ACCOUNT_TYPES: readonly AccountType[] = ["client", "agent", "developer", "admin"];
export const PLATFORM_ROLES: readonly PlatformRole[] = ["super_admin", "ops_admin", "ai_admin", "compliance_admin", "billing_admin", "support_admin"];
export const USERS_PAGE_SIZE = 25;
export const MAX_REASON = 500;

/** One membership row of the detail answer (`MembershipSummarySerializer`, typed `unknown[]` in the schema). */
export type MembershipSummary = {
  id: number;
  organization_id: string;
  organization_name: string;
  org_type: string;
  market: string | null;
  role: string;
  employment_type: string;
  is_primary: boolean;
  joined_at: string;
};

export function membershipsOf(user: UserAdminDetail): MembershipSummary[] {
  return (user.memberships as unknown[]).filter(
    (m): m is MembershipSummary => typeof m === "object" && m !== null && typeof (m as MembershipSummary).organization_id === "string",
  );
}

export type UserFilters = { q: string; type: string; status: "" | "active" | "inactive"; page: number };

export function readUserFilters(search: URLSearchParams): UserFilters {
  const type = search.get("type") ?? "";
  const status = search.get("status") ?? "";
  return {
    q: (search.get("q") ?? "").trim().slice(0, 100),
    type: (ACCOUNT_TYPES as readonly string[]).includes(type) ? type : "",
    status: status === "active" || status === "inactive" ? status : "",
    page: Math.max(1, Number.parseInt(search.get("page") ?? "1", 10) || 1),
  };
}

export function userFilterQuery(f: UserFilters): string {
  const q = new URLSearchParams();
  if (f.q) q.set("q", f.q);
  if (f.type) q.set("type", f.type);
  if (f.status) q.set("status", f.status);
  if (f.page > 1) q.set("page", String(f.page));
  const s = q.toString();
  return s ? `?${s}` : "";
}

/** Status filter and paging happen here: the backend has neither (FBG-106). */
export function pageOfUsers(all: UserList[], f: Pick<UserFilters, "status" | "page">) {
  const rows = f.status ? all.filter((u) => (f.status === "active") === (u.is_active !== false)) : all;
  const pages = Math.max(1, Math.ceil(rows.length / USERS_PAGE_SIZE));
  const page = Math.min(f.page, pages);
  return { rows: rows.slice((page - 1) * USERS_PAGE_SIZE, page * USERS_PAGE_SIZE), total: rows.length, page, pages };
}

export const userKeys = {
  all: ["admin", "users"] as const,
  list: (q: string, type: string) => [...userKeys.all, "list", q, type] as const,
  detail: (id: string) => [...userKeys.all, "detail", id] as const,
};

export function useUsers(q: string, type: string) {
  return useQuery({
    queryKey: userKeys.list(q, type),
    queryFn: ({ signal }) => authUsersList({ ...(q ? { search: q } : {}), ...(type ? { role: type } : {}) }, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useUser(id: string) {
  return useQuery({
    queryKey: userKeys.detail(id),
    queryFn: ({ signal }) => authUsersRetrieve(id, { signal }),
  });
}

/** Every write answers the account; keep the detail fresh and the lists honest. */
function useUserWrite<V>(id: string, fn: (v: V) => Promise<UserAdminDetail | UserList>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async (user) => {
      if ("memberships" in user) qc.setQueryData(userKeys.detail(id), user);
      else await qc.invalidateQueries({ queryKey: userKeys.detail(id) });
      await qc.invalidateQueries({ queryKey: [...userKeys.all, "list"] });
    },
  });
}

export function useEditUser(id: string) {
  return useUserWrite(id, (v: { name: string; email: string }) => authUsersPartialUpdate(id, { name: v.name || null, email: v.email }));
}

export function useReactivate(id: string) {
  return useUserWrite(id, () => authUsersPartialUpdate(id, { is_active: true }));
}

export function useDeactivate(id: string) {
  return useUserWrite(id, (reason: string) => authUsersDeactivateCreate(id, { reason }));
}

export function useResetMfa(id: string) {
  return useUserWrite(id, (reason: string) => authUsersMfaResetCreate(id, { reason }));
}

export function useSetPlatformRole(id: string) {
  return useUserWrite(id, (v: { role: PlatformRole | null; reason: string }) =>
    authUsersPlatformRolePartialUpdate(id, { platform_role: v.role, ...(v.reason ? { reason: v.reason } : {}) }),
  );
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: UserCreateRequest) => authUsersCreate(v),
    onSuccess: () => qc.invalidateQueries({ queryKey: [...userKeys.all, "list"] }),
  });
}

/**
 * `+92 300 1234567` or `0092-300-1234567` → `+923001234567`. A national number (`0300…`) is refused:
 * the country can't be guessed for platform-wide accounts, so the form asks for the country code.
 */
export function toE164(raw: string): string | null {
  const v = raw.replace(/[\s\-().]/g, "");
  const e = v.startsWith("+") ? v : v.startsWith("00") ? `+${v.slice(2)}` : null;
  return e && /^\+[1-9][0-9]{6,14}$/.test(e) ? e : null;
}
