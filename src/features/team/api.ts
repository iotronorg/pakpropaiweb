"use client";

/**
 * FE-ORG-004 Team (SCR-ORG-090…094) against pakpropai@b25ddb2 apps/organizations/views.py + membership.py.
 * Every call acts on the active organization (`X-Organization-ID`, membership-based — unlike
 * `organizations/me/`, FBG-072):
 *
 *   GET    organizations/me/members/              [{id, user_id, user_phone|null, user_name, agent_id, role,
 *                                                  employment_type, is_active, joined_at}] — staff roles read
 *                                                  (FBG-037); `user_phone` only for owner/org admin.
 *   POST   organizations/me/members/              {phone, role, employment_type} → 201 OrgInvite (pending; the
 *                                                  person joins on accepting). 404 no account with this phone,
 *                                                  409 already a member / already invited, 403 role not grantable.
 *   GET    organizations/me/invites/              open invites (owner/org admin only, else 403)
 *   DELETE organizations/me/invites/{id}/         204; 409 when no longer open
 *   PATCH  organizations/me/members/{id}/         {role, employment_type?} → member. The owner can't be changed;
 *                                                  owner is never grantable; granting/changing org_admin is
 *                                                  owner-only (403 `membership_forbidden`).
 *   DELETE organizations/me/members/{id}/         204; the owner can't be removed (400); org admin owner-only.
 *   POST   organizations/me/ownership/transfer/   {membership_id: int} → {organization_id, owner}. Target must be
 *                                                  an active org admin on a developer account (400 otherwise);
 *                                                  the previous owner stays as org admin.
 *
 * Agent applications (KI-FE-085, owner 2026-12-12: on the Team page; backend FBG-175) — owners/org admins:
 *   GET    organizations/me/applications/              pending applications, oldest first (no identity numbers)
 *   POST   organizations/me/applications/{id}/approve/ → {detail, member_id}. 402 no free agent seat;
 *                                                  409 `applications.not_pending`; 404 `applications.not_found`
 *   POST   organizations/me/applications/{id}/reject/  {rejection_reason} → 204; the applicant is told the reason.
 *   Others: 403 `applications.forbidden`. An applicant isn't listed as a member until approved.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { OrgApplication } from "@/lib/api/generated/model";
import { orgKey } from "@/lib/api/query-keys";
import { SESSION_QUERY_KEY } from "@/lib/session/use-session";
import type { OrgRole, WorkspaceOrgId } from "@/lib/session/types";

export const ROLES: readonly OrgRole[] = ["owner", "org_admin", "team_manager", "sales_manager", "crm_operator", "agent", "freelance_agent", "viewer"];
export const EMPLOYMENT_TYPES = ["internal", "freelance"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export type Member = {
  id: string;
  user_id: string;
  user_phone: string | null;
  user_name: string | null;
  agent_id: number | null;
  role: OrgRole;
  employment_type: EmploymentType | string;
  is_active: boolean;
  joined_at: string;
};

export type Invite = {
  id: number;
  organization_id: string;
  organization_name: string;
  invitee_phone: string;
  invited_by_name: string | null;
  role: OrgRole;
  employment_type: EmploymentType | string;
  status: "pending" | "accepted" | "declined" | "revoked" | "expired" | string;
  created_at: string;
  expires_at: string;
  responded_at: string | null;
};

export const teamKeys = {
  all: (orgId: WorkspaceOrgId) => orgKey(orgId, "team"),
  members: (orgId: WorkspaceOrgId) => orgKey(orgId, "team", "members"),
  invites: (orgId: WorkspaceOrgId) => orgKey(orgId, "team", "invites"),
  applications: (orgId: WorkspaceOrgId) => orgKey(orgId, "team", "applications"),
};

export type Application = OrgApplication;

/** Owner first, then by role rank, then by name. */
export function sortMembers(list: Member[]): Member[] {
  const rank = (r: string) => {
    const i = ROLES.indexOf(r as OrgRole);
    return i < 0 ? ROLES.length : i;
  };
  return [...list].sort((a, b) => rank(a.role) - rank(b.role) || (a.user_name ?? "").localeCompare(b.user_name ?? ""));
}

export function useMembers(orgId: WorkspaceOrgId) {
  return useQuery({
    queryKey: teamKeys.members(orgId),
    queryFn: ({ signal }) => api.get<Member[]>("/organizations/me/members/", { signal }).then((r) => sortMembers(r.data)),
  });
}

export function useInvites(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery({
    queryKey: teamKeys.invites(orgId),
    queryFn: ({ signal }) => api.get<Invite[]>("/organizations/me/invites/", { signal }).then((r) => r.data),
    enabled,
  });
}

export function useApplications(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery({
    queryKey: teamKeys.applications(orgId),
    queryFn: ({ signal }) => api.get<Application[]>("/organizations/me/applications/", { signal }).then((r) => r.data),
    enabled,
  });
}

/* ── Grant policy (mirrors membership.check_invite / change_role / remove_member) ── */

/** Roles the actor may give by invite or role change: never owner; org admin only by the owner. */
export function grantableRoles(actor: OrgRole | null | undefined): OrgRole[] {
  if (actor !== "owner" && actor !== "org_admin") return [];
  return ROLES.filter((r) => r !== "owner" && (r !== "org_admin" || actor === "owner"));
}

/** Whether the actor may change or remove this member at all. */
export function canManageMember(actor: OrgRole | null | undefined, member: Member, selfUserId: string | undefined): boolean {
  if (actor !== "owner" && actor !== "org_admin") return false;
  if (member.role === "owner") return false; // transfer ownership instead
  if (member.user_id === selfUserId) return false; // no self-demotion / self-removal from here
  if (member.role === "org_admin" && actor !== "owner") return false;
  return true;
}

/** Members who can receive ownership: active org admins other than the caller. */
export const transferCandidates = (members: Member[], selfUserId: string | undefined) =>
  members.filter((m) => m.role === "org_admin" && m.is_active && m.user_id !== selfUserId);

/** E.164: "+" and 8–15 digits once spaces/dashes are removed. */
export const cleanPhone = (v: string) => v.replace(/[\s-]/g, "");
export const validPhone = (v: string) => /^\+[1-9]\d{7,14}$/.test(cleanPhone(v));

/* ── Mutations ───────────────────────────────────────────────────────────── */

function useRefresh(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: teamKeys.all(orgId) });
}

export function useInviteMember(orgId: WorkspaceOrgId) {
  const refresh = useRefresh(orgId);
  return useMutation({
    mutationFn: (body: { phone: string; role: OrgRole; employment_type: EmploymentType }) =>
      api.post<Invite>("/organizations/me/members/", { ...body, phone: cleanPhone(body.phone) }).then((r) => r.data),
    onSuccess: () => void refresh(),
  });
}

export function useRevokeInvite(orgId: WorkspaceOrgId) {
  const refresh = useRefresh(orgId);
  return useMutation({
    mutationFn: (id: number) => api.delete(`/organizations/me/invites/${id}/`).then(() => undefined),
    onSuccess: () => void refresh(),
  });
}

export function useUpdateMember(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, role, employment_type }: { id: string; role: OrgRole; employment_type: string }) =>
      api.patch<Member>(`/organizations/me/members/${encodeURIComponent(id)}/`, { role, employment_type }).then((r) => r.data),
    onSuccess: (m) => {
      qc.setQueryData<Member[]>(teamKeys.members(orgId), (list) => (list ? sortMembers(list.map((x) => (x.id === m.id ? { ...x, ...m } : x))) : list));
      void qc.invalidateQueries({ queryKey: teamKeys.members(orgId) });
    },
  });
}

export function useRemoveMember(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/organizations/me/members/${encodeURIComponent(id)}/`).then(() => id),
    onSuccess: (id) => {
      qc.setQueryData<Member[]>(teamKeys.members(orgId), (list) => list?.filter((x) => x.id !== id));
      void qc.invalidateQueries({ queryKey: teamKeys.members(orgId) });
    },
  });
}

export function useTransferOwnership(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (membershipId: string) =>
      api.post<{ organization_id: string; owner: Member }>("/organizations/me/ownership/transfer/", { membership_id: Number(membershipId) }).then((r) => r.data),
    // Not awaited: the session refetch turns the caller into an org admin, which unmounts the transfer
    // dialog — awaiting it would drop the caller's confirmation (same trap as FE-ADR-032).
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: teamKeys.all(orgId) });
      void qc.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
    },
  });
}

/** Approve or reject an application; either way the lists (applications, members) are refetched. */
export function useDecideApplication(orgId: WorkspaceOrgId) {
  const refresh = useRefresh(orgId);
  return useMutation({
    mutationFn: (d: { id: number; approve: true } | { id: number; approve: false; reason: string }) =>
      d.approve
        ? api.post(`/organizations/me/applications/${d.id}/approve/`).then(() => undefined)
        : api.post(`/organizations/me/applications/${d.id}/reject/`, { rejection_reason: d.reason.trim() }).then(() => undefined),
    onSettled: () => void refresh(),
  });
}
