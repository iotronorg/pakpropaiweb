"use client";

/**
 * SCR-ORG-090 Team (FE-ORG-004) at /w/[orgId]/team, with the invite dialog (SCR-ORG-092), member drawer
 * (SCR-ORG-093) and ownership transfer (SCR-ORG-094).
 *
 * Staff read the roster (`team.view`; phone numbers only reach owners/org admins — FBG-037). Owners and org
 * admins (`team.manage`) invite existing RealTron accounts by phone, see and revoke pending invites, change
 * roles and remove members within the backend's grant policy (owner untouchable; org admin owner-only; no
 * self-change). The owner (`team.transfer_ownership`) hands ownership to an org admin. Owners and org admins
 * also approve or reject agents who applied to join (Applications tab; KI-FE-085, owner 2026-12-12; backend
 * FBG-175) — under `team.manage`, no separate capability.
 */
import { Check, Copy, Crown, Inbox, Lock, MoreHorizontal, Search, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { RadioGroup } from "@/components/ui/Choice";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Sheet, SheetContent } from "@/components/ui/Sheet";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDate, formatPhone, type AppLocale } from "@/lib/format";
import { useCan, useCapabilities } from "@/lib/permissions/react";
import type { OrgRole } from "@/lib/session/types";
import { useSession } from "@/lib/session/use-session";
import { ltr } from "@/features/settings/parts";
import { useBillingUsage } from "@/features/billing/billing-api";
import { cn } from "@/lib/utils";

/** Roles that take an agent seat (billing.ledger SEAT_ROLES). */
const SEAT_ROLES: readonly OrgRole[] = ["agent", "freelance_agent"];
import {
  EMPLOYMENT_TYPES,
  canManageMember,
  grantableRoles,
  transferCandidates,
  useApplications,
  useDecideApplication,
  useInviteMember,
  useInvites,
  useMembers,
  useRemoveMember,
  useRevokeInvite,
  useTransferOwnership,
  useUpdateMember,
  cleanPhone,
  validPhone,
  type Application,
  type EmploymentType,
  type Invite,
  type Member,
} from "./api";

const ROLE_TONE: Partial<Record<OrgRole, Tone>> = { owner: "brand", org_admin: "info" };

function useActor(orgId: string) {
  const { data: session } = useSession();
  const membership = session?.memberships.find((m) => m.organization.id === orgId);
  return {
    role: membership?.role ?? null,
    orgName: membership?.organization.name ?? "",
    selfId: session?.user.id,
    timeZone: session?.timeZone ?? undefined,
  };
}

export function TeamPage({ orgId }: { orgId: string }) {
  const t = useTranslations("teamPage");
  const caps = useCapabilities();
  const canView = caps.has("team.view") || caps.has("team.manage");
  const canManage = caps.has("team.manage");
  const canTransfer = caps.has("team.transfer_ownership");
  const [inviting, setInviting] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [tab, setTab] = useState("members");
  const applications = useApplications(orgId, canManage);
  const waiting = applications.data?.length ?? 0;

  if (!canView) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
            <Users aria-hidden className="size-6 text-muted" />
            {t("title")}
          </h1>
          <p className="mt-1 text-sm text-muted">{canManage ? t("subtitleManage") : t("subtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canTransfer && (
            <Button variant="secondary" icon={<Crown aria-hidden className="size-4" />} onClick={() => setTransferring(true)}>
              {t("transfer.open")}
            </Button>
          )}
          {canManage && (
            <Button icon={<UserPlus aria-hidden className="size-4" />} onClick={() => setInviting(true)}>
              {t("invite.open")}
            </Button>
          )}
        </div>
      </header>

      {canManage ? (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList aria-label={t("title")}>
            <TabsTrigger value="members">{t("tabs.members")}</TabsTrigger>
            <TabsTrigger value="invites">{t("tabs.invites")}</TabsTrigger>
            <TabsTrigger value="applications">{waiting ? t("tabs.applicationsCount", { count: waiting }) : t("tabs.applications")}</TabsTrigger>
          </TabsList>
          <TabsContent value="members" className="pt-4">
            <MembersList orgId={orgId} canManage />
          </TabsContent>
          <TabsContent value="invites" className="pt-4">
            <InvitesList orgId={orgId} onInvite={() => setInviting(true)} />
          </TabsContent>
          <TabsContent value="applications" className="pt-4">
            <ApplicationsList orgId={orgId} />
          </TabsContent>
        </Tabs>
      ) : (
        <MembersList orgId={orgId} canManage={false} />
      )}

      {canManage && <InviteDialog orgId={orgId} open={inviting} onOpenChange={setInviting} onSent={() => setTab("invites")} />}
      {canTransfer && <TransferDialog orgId={orgId} open={transferring} onOpenChange={setTransferring} />}
    </div>
  );
}

/* ── Members ─────────────────────────────────────────────────────────────── */

/** An agent's name opens their page (FE-ORG-008) for those who see routing; others see the name. */
function MemberName({ orgId, member, name }: { orgId: string; member: Member; name: string }) {
  const canOpen = useCan("routing.view");
  if (!canOpen || member.agent_id == null) return <bdi>{name}</bdi>;
  return (
    <Link href={`/w/${orgId}/team/agents/${member.agent_id}`} className="text-brand-fg underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-focus">
      <bdi>{name}</bdi>
    </Link>
  );
}

function MembersList({ orgId, canManage }: { orgId: string; canManage: boolean }) {
  const t = useTranslations("teamPage");
  const tRole = useTranslations("workspace.orgRole");
  const locale = useLocale() as AppLocale;
  const actor = useActor(orgId);
  const q = useMembers(orgId);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<Member | null>(null);

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    const list = q.data ?? [];
    if (!s) return list;
    const digits = s.replace(/\D/g, "");
    return list.filter((m) => (m.user_name ?? "").toLowerCase().includes(s) || (digits && (m.user_phone ?? "").includes(digits)));
  }, [q.data, search]);

  if (q.isPending) return <SkeletonRows rows={6} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} variant="page" />;

  const showPhones = q.data.some((m) => m.user_phone);
  const manageable = (m: Member) => canManage && canManageMember(actor.role, m, actor.selfId);
  const name = (m: Member) => m.user_name || t("noName");
  const joined = (m: Member) => formatDate(m.joined_at, { locale, timeZone: actor.timeZone });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input type="search" className="ps-9" aria-label={t("search")} placeholder={t("search")} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <p className="text-sm text-muted" aria-live="polite">
          {t("count", { count: rows.length })}
        </p>
      </div>
      {!showPhones && <p className="text-xs text-muted">{t("phonesHidden")}</p>}

      {rows.length === 0 ? (
        <EmptyState icon={<Users />} title={search ? t("noMatch") : t("empty")} />
      ) : (
        <>
          {/* Desktop table */}
          <Card className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="border-b border-default text-start text-xs text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("col.name")}</th>
                  {showPhones && <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("col.phone")}</th>}
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("col.role")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("col.employment")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("col.joined")}</th>
                  {canManage && <th scope="col" className="px-4 py-2.5"><span className="sr-only">{t("col.actions")}</span></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ds-border-default)]">
                {rows.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3 font-medium text-default">
                      <span className="inline-flex flex-wrap items-center gap-2">
                        <MemberName orgId={orgId} member={m} name={name(m)} />
                        {m.user_id === actor.selfId && <StatusBadge tone="neutral" label={t("you")} />}
                      </span>
                    </td>
                    {showPhones && (
                      <td className="px-4 py-3 text-muted">{m.user_phone ? <bdi dir="ltr">{formatPhone(m.user_phone)}</bdi> : "—"}</td>
                    )}
                    <td className="px-4 py-3">
                      <StatusBadge tone={ROLE_TONE[m.role] ?? "neutral"} label={tRole.has(m.role) ? tRole(m.role) : m.role} />
                    </td>
                    <td className="px-4 py-3 text-muted">{t.has(`employment.${m.employment_type}`) ? t(`employment.${m.employment_type}`) : m.employment_type}</td>
                    <td className="px-4 py-3 text-muted">{joined(m)}</td>
                    {canManage && (
                      <td className="px-4 py-3 text-end">
                        {manageable(m) && (
                          <Button variant="ghost" size="sm" icon={<MoreHorizontal aria-hidden className="size-4" />} aria-label={t("manageLabel", { name: name(m) })} onClick={() => setOpen(m)}>
                            {t("manage")}
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {/* Phone cards */}
          <ul className="space-y-2 md:hidden">
            {rows.map((m) => (
              <li key={m.id}>
                <Card>
                  <div className="flex items-start gap-3 p-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="flex flex-wrap items-center gap-2 font-medium text-default">
                        <MemberName orgId={orgId} member={m} name={name(m)} />
                        {m.user_id === actor.selfId && <StatusBadge tone="neutral" label={t("you")} />}
                      </p>
                      <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
                        <StatusBadge tone={ROLE_TONE[m.role] ?? "neutral"} label={tRole.has(m.role) ? tRole(m.role) : m.role} />
                        <span>{t.has(`employment.${m.employment_type}`) ? t(`employment.${m.employment_type}`) : m.employment_type}</span>
                      </p>
                      {/* UX-AUD-116: own line; as a "· joined …" item it wrapped with the dot first. */}
                      <p className="text-xs text-muted">{t("joinedOn", { date: joined(m) })}</p>
                      {m.user_phone && (
                        <p className="text-xs text-muted">
                          <bdi dir="ltr">{formatPhone(m.user_phone)}</bdi>
                        </p>
                      )}
                    </div>
                    {manageable(m) && (
                      <Button variant="ghost" size="sm" aria-label={t("manageLabel", { name: name(m) })} onClick={() => setOpen(m)}>
                        <MoreHorizontal aria-hidden className="size-4" />
                      </Button>
                    )}
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </>
      )}

      {open && <MemberSheet key={open.id} orgId={orgId} member={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function MemberSheet({ orgId, member, onClose }: { orgId: string; member: Member; onClose: () => void }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("teamPage");
  const tRole = useTranslations("workspace.orgRole");
  const toast = useToast();
  const actor = useActor(orgId);
  const update = useUpdateMember(orgId);
  const remove = useRemoveMember(orgId);
  const [role, setRole] = useState<OrgRole>(member.role);
  const [employment, setEmployment] = useState<string>(member.employment_type);
  const [error, setError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const roles = grantableRoles(actor.role);
  const options = (roles.includes(member.role) ? roles : [member.role, ...roles]).map((r) => ({ value: r, label: tRole.has(r) ? tRole(r) : r }));
  const dirty = role !== member.role || employment !== member.employment_type;
  const name = member.user_name || t("noName");

  function save() {
    setError(null);
    update.mutateAsync({ id: member.id, role, employment_type: employment }).then(
      () => {
        toast({ tone: "success", title: t("member.saved", { name }) });
        onClose();
      },
      (e) => setError(toApiError(e).code === "billing.agent_seats_full" ? t("invite.seatsFullServer") : errorMessage(e)),
    );
  }

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        title={name}
        description={member.user_phone ? <bdi dir="ltr">{formatPhone(member.user_phone)}</bdi> : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button loading={update.isPending} disabled={!dirty} onClick={save}>
              {t("member.save")}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <Field label={t("member.role")} helper={<RoleHelp role={role} actor={actor.role} />}>
            <Select value={role} onValueChange={(v) => setRole(v as OrgRole)} options={options} />
          </Field>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-default">{t("member.employment")}</legend>
            <RadioGroup
              name="employment_type"
              value={employment}
              onValueChange={setEmployment}
              options={EMPLOYMENT_TYPES.map((e) => ({ value: e, label: t(`employment.${e}`), description: t(`employment.${e}Body`) }))}
            />
          </fieldset>
          {error && <Alert tone="danger" title={t("member.failed")}>{error}</Alert>}
          <div className="border-t border-default pt-4">
            <p className="mb-2 text-sm text-muted">{t("member.removeBody")}</p>
            <Button variant="danger" disabled={remove.isPending} onClick={() => setConfirmRemove(true)}>
              {t("member.remove")}
            </Button>
          </div>
        </div>
        <ConfirmDialog
          open={confirmRemove}
          onOpenChange={setConfirmRemove}
          title={t("member.removeTitle", { name })}
          description={t("member.removeConfirm")}
          confirmLabel={t("member.remove")}
          cancelLabel={t("cancel")}
          destructive
          // A rejection stays in the confirm dialog (ConfirmDialog shows it).
          onConfirm={() =>
            remove.mutateAsync(member.id).then(() => {
              toast({ tone: "success", title: t("member.removed", { name }) });
              onClose();
            })
          }
        />
      </SheetContent>
    </Sheet>
  );
}

/* ── Invites ─────────────────────────────────────────────────────────────── */

function InvitesList({ orgId, onInvite }: { orgId: string; onInvite: () => void }) {
  const t = useTranslations("teamPage");
  const tRole = useTranslations("workspace.orgRole");
  const locale = useLocale() as AppLocale;
  const actor = useActor(orgId);
  const toast = useToast();
  const q = useInvites(orgId, true);
  const revoke = useRevokeInvite(orgId);
  const message = useInviteMessage(orgId);
  const [confirm, setConfirm] = useState<Invite | null>(null);

  if (q.isPending) return <SkeletonRows rows={4} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} variant="page" />;
  if (q.data.length === 0) {
    return (
      <EmptyState
        icon={<UserPlus />}
        title={t("invites.empty")}
        description={t("invites.emptyBody")}
        action={<Button onClick={onInvite}>{t("invite.open")}</Button>}
      />
    );
  }
  const date = (v: string) => formatDate(v, { locale, timeZone: actor.timeZone });
  return (
    <>
      <ul className="space-y-2">
        {q.data.map((inv) => (
          <li key={inv.id}>
            <Card>
              <div className="flex flex-wrap items-center gap-3 p-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-default">
                    <bdi dir="ltr">{formatPhone(inv.invitee_phone)}</bdi>
                    <StatusBadge tone={ROLE_TONE[inv.role] ?? "neutral"} label={tRole.has(inv.role) ? tRole(inv.role) : inv.role} />
                  </p>
                  <p className="text-xs text-muted">
                    {inv.invited_by_name
                      ? t.rich("invites.meta", { by: () => <bdi>{inv.invited_by_name}</bdi>, sent: date(inv.created_at), expires: date(inv.expires_at) })
                      : t("invites.metaNoBy", { sent: date(inv.created_at), expires: date(inv.expires_at) })}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <CopyMessageButton size="sm" text={message(inv)} />
                  <Button variant="ghost" size="sm" onClick={() => setConfirm(inv)}>
                    {t("invites.revoke")}
                  </Button>
                </div>
              </div>
            </Card>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={t("invites.revokeTitle")}
        description={confirm ? t("invites.revokeBody", { phone: formatPhone(confirm.invitee_phone) }) : ""}
        confirmLabel={t("invites.revoke")}
        cancelLabel={t("cancel")}
        destructive
        onConfirm={() =>
          confirm &&
          revoke.mutateAsync(confirm.id).then(() => toast({ tone: "success", title: t("invites.revoked") }))
        }
      />
    </>
  );
}

/* ── Agent applications (KI-FE-085, FBG-175) ─────────────────────────────── */

function ApplicationsList({ orgId }: { orgId: string }) {
  const t = useTranslations("teamPage.applications");
  const tTeam = useTranslations("teamPage");
  const locale = useLocale() as AppLocale;
  const actor = useActor(orgId);
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const q = useApplications(orgId, true);
  const decide = useDecideApplication(orgId);
  const [approving, setApproving] = useState<Application | null>(null);
  const [rejecting, setRejecting] = useState<Application | null>(null);
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);

  if (q.isPending) return <SkeletonRows rows={3} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} variant="page" />;
  if (q.data.length === 0) return <EmptyState icon={<Inbox />} title={t("empty")} description={t("emptyBody")} />;

  /** A refusal in the person's language: no free seat, decided by someone else, or the general message. */
  const explain = (e: unknown): never => {
    const err = toApiError(e);
    if (err.status === 402) throw new Error(t("noSeat"));
    if (err.code === "applications.not_pending" || err.code === "applications.not_found") throw new Error(t("alreadyDecided"));
    throw new Error(errorMessage(e));
  };
  const date = (v: string) => formatDate(v, { locale, timeZone: actor.timeZone });
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x) : []);

  return (
    <>
      <ul className="space-y-2">
        {q.data.map((a) => {
          const places = [a.primary_city, ...list(a.cities).filter((c) => c !== a.primary_city)].filter(Boolean);
          return (
            <li key={a.id}>
              <Card>
                <div className="flex flex-wrap items-start gap-3 p-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium text-default">
                      <bdi>{a.name}</bdi>
                      <StatusBadge tone="warning" label={t("pending")} />
                    </p>
                    <p className="text-sm text-muted">
                      <bdi dir="ltr">{formatPhone(a.phone)}</bdi>
                      {a.email && (
                        <>
                          {" · "}
                          <bdi dir="ltr">{a.email}</bdi>
                        </>
                      )}
                    </p>
                    <p className="text-xs text-muted">
                      {a.license_number ? t.rich("licence", { number: () => <bdi dir="ltr">{a.license_number}</bdi> }) : t("noLicence")}
                      {" · "}
                      {t("experience", { years: a.years_experience })}
                      {places.length > 0 && <> · <bdi>{places.join(", ")}</bdi></>}
                      {" · "}
                      {t("applied", { date: date(a.applied_at) })}
                    </p>
                    {a.bio && <p className="text-sm text-default"><bdi>{a.bio}</bdi></p>}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="secondary" size="sm" onClick={() => { setReason(""); setTried(false); setRejecting(a); }}>
                      {t("reject")}
                    </Button>
                    <Button size="sm" onClick={() => setApproving(a)}>
                      {t("approve")}
                    </Button>
                  </div>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={!!approving}
        onOpenChange={(o) => !o && setApproving(null)}
        title={t("approveTitle")}
        description={approving ? t("approveBody", { name: approving.name }) : ""}
        confirmLabel={t("approve")}
        cancelLabel={tTeam("cancel")}
        onConfirm={() =>
          approving &&
          decide.mutateAsync({ id: approving.id, approve: true }).then(
            () => toast({ tone: "success", title: t("approved", { name: approving.name }) }),
            explain,
          )
        }
      />
      <ConfirmDialog
        open={!!rejecting}
        onOpenChange={(o) => !o && setRejecting(null)}
        title={t("rejectTitle")}
        description={rejecting ? t("rejectBody", { name: rejecting.name }) : ""}
        confirmLabel={t("reject")}
        cancelLabel={tTeam("cancel")}
        destructive
        onConfirm={() => {
          setTried(true);
          if (!rejecting) return;
          if (!reason.trim()) throw new Error(t("reasonRequired"));
          return decide.mutateAsync({ id: rejecting.id, approve: false, reason }).then(
            () => toast({ tone: "success", title: t("rejected", { name: rejecting.name }) }),
            explain,
          );
        }}
      >
        <Field label={t("reason")} required helper={t("reasonHelp")} error={tried && !reason.trim() ? t("reasonRequired") : undefined}>
          <Textarea rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </ConfirmDialog>
    </>
  );
}

/** The message an inviter sends the person themselves (UX-AUD-031): a number with no RealTron account gets no
 * WhatsApp notice (FBG-075), and the inviter can't be told which case it is. Signing in with a WhatsApp code
 * creates the account and claims the invite; `next` opens the invitations. */
function useInviteMessage(orgId: string) {
  const t = useTranslations("teamPage.invite");
  const tRole = useTranslations("workspace.orgRole");
  const locale = useLocale() as AppLocale;
  const actor = useActor(orgId);
  return (inv: Pick<Invite, "role" | "invitee_phone" | "expires_at">) =>
    t("message", {
      org: actor.orgName,
      role: tRole.has(inv.role) ? tRole(inv.role) : inv.role,
      phone: formatPhone(inv.invitee_phone),
      link: `${typeof window === "undefined" ? "" : window.location.origin}/login?next=/account/invites`,
      expires: formatDate(inv.expires_at, { locale, timeZone: actor.timeZone }),
    });
}

function CopyMessageButton({ text, size = "md", variant = "secondary" }: { text: string; size?: "sm" | "md"; variant?: "primary" | "secondary" }) {
  const t = useTranslations("teamPage.invite");
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant={variant}
      size={size}
      icon={copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
      onClick={() =>
        navigator.clipboard
          ?.writeText(text)
          .then(() => {
            setCopied(true);
            toast({ tone: "success", title: t("copied") });
          })
          .catch(() => toast({ tone: "error", title: t("copyFailed") }))
      }
    >
      {copied ? t("copiedShort") : t("copy")}
    </Button>
  );
}

function InviteDialog({ orgId, open, onOpenChange, onSent }: { orgId: string; open: boolean; onOpenChange: (o: boolean) => void; onSent: () => void }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("teamPage");
  const tRole = useTranslations("workspace.orgRole");
  const locale = useLocale() as AppLocale;
  const actor = useActor(orgId);
  const invite = useInviteMember(orgId);
  const members = useMembers(orgId);
  const invites = useInvites(orgId, open);
  const message = useInviteMessage(orgId);
  const seats = useBillingUsage(orgId, useCapabilities().has("billing.manage")).data?.usage.agents;
  const roles = grantableRoles(actor.role);
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<OrgRole>("agent");
  const [employment, setEmployment] = useState<EmploymentType>("internal");
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<{ text: string; toInvites?: boolean; toBilling?: boolean } | null>(null);
  const [sent, setSent] = useState<Invite | null>(null);
  const phoneOk = validPhone(phone);
  // UX-J11 (owner 2026-12-17): an agent role needs a free seat; say so before they type a number.
  const seatsFull = SEAT_ROLES.includes(role) && seats?.remaining === 0;

  function reset() {
    setPhone("");
    setRole("agent");
    setEmployment("internal");
    setTried(false);
    setError(null);
    setSent(null);
    invite.reset();
  }

  function close() {
    const wasSent = !!sent;
    reset();
    onOpenChange(false);
    if (wasSent) onSent();
  }

  function submit() {
    setTried(true);
    if (!phoneOk || seatsFull) return;
    // UX-AUD-032: say who it is before asking the server (owners and admins see members' phones).
    const clean = cleanPhone(phone);
    const member = members.data?.find((m) => m.user_phone === clean);
    if (member) return setError({ text: t("invite.alreadyMember", { name: member.user_name || formatPhone(clean) }) });
    if (invites.data?.some((i) => i.invitee_phone === clean)) return setError({ text: t("invite.alreadyInvited"), toInvites: true });
    setError(null);
    invite.mutateAsync({ phone, role, employment_type: employment }).then(
      (inv) => setSent(inv),
      (e) => {
        const err = toApiError(e);
        if (err.code === "billing.agent_seats_full") return setError({ text: t("invite.seatsFullServer"), toBilling: true });
        if (err.status === 409) {
          const pending = /invitation/i.test(err.message);
          return setError(pending ? { text: t("invite.alreadyInvited"), toInvites: true } : { text: t("invite.alreadyMemberNoName") });
        }
        setError({ text: err.fieldError("phone") ?? errorMessage(e) });
      },
    );
  }

  const text = sent ? message(sent) : "";

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      {sent ? (
        <DialogContent
          title={t("invite.sentTitle")}
          description={t.rich("invite.sentLead", { phone: () => <bdi dir="ltr">{formatPhone(sent.invitee_phone)}</bdi>, expires: formatDate(sent.expires_at, { locale, timeZone: actor.timeZone }) })}
          footer={
            <>
              <Button variant="secondary" onClick={reset}>
                {t("invite.another")}
              </Button>
              <Button onClick={close}>{t("invite.done")}</Button>
            </>
          }
        >
          <div className="space-y-3">
            <p className="text-sm text-muted">{t("invite.sentBody")}</p>
            <Field label={t("invite.messageLabel")}>
              <Textarea readOnly rows={5} value={text} onFocus={(e) => e.currentTarget.select()} />
            </Field>
            <CopyMessageButton text={text} />
          </div>
        </DialogContent>
      ) : (
        <DialogContent
          title={t("invite.title")}
          description={t("invite.body")}
          footer={
            <>
              <Button variant="secondary" onClick={close}>
                {t("cancel")}
              </Button>
              <Button type="submit" form="team-invite" loading={invite.isPending} disabled={seatsFull}>
                {t("invite.send")}
              </Button>
            </>
          }
        >
          <form
            id="team-invite"
            noValidate
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <Field label={t("invite.phone")} required helper={t("invite.phoneHelp")} error={tried && !phoneOk ? t.rich("invite.phoneInvalid", { ltr }) : undefined}>
              <Input
                dir="ltr"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                placeholder="+971 50 123 4567"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setError(null);
                }}
              />
            </Field>
            <Field label={t("invite.role")} helper={<RoleHelp role={role} actor={actor.role} />}>
              <Select value={role} onValueChange={(v) => setRole(v as OrgRole)} options={roles.map((r) => ({ value: r, label: tRole.has(r) ? tRole(r) : r }))} />
            </Field>
            {seatsFull && (
              <Alert tone="warning" title={t("invite.failed")}>
                <p>{t("invite.seatsFull", { limit: seats?.limit ?? 0 })}</p>
                <Link href={`/w/${orgId}/billing`} className={cn(buttonClasses("secondary", "sm"), "mt-2")}>
                  {t("invite.seePlans")}
                </Link>
              </Alert>
            )}
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-default">{t("member.employment")}</legend>
              <RadioGroup
                name="invite_employment"
                value={employment}
                onValueChange={(v) => setEmployment(v as EmploymentType)}
                options={EMPLOYMENT_TYPES.map((e) => ({ value: e, label: t(`employment.${e}`), description: t(`employment.${e}Body`) }))}
              />
            </fieldset>
            <div aria-live="polite">
              {error && (
                <Alert tone="danger" title={t("invite.failed")}>
                  <p>{error.text}</p>
                  {error.toBilling && (
                    <Link href={`/w/${orgId}/billing`} className={cn(buttonClasses("secondary", "sm"), "mt-2")}>
                      {t("invite.seePlans")}
                    </Link>
                  )}
                  {error.toInvites && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="mt-2"
                      onClick={() => {
                        reset();
                        onOpenChange(false);
                        onSent();
                      }}
                    >
                      {t("invite.seePending")}
                    </Button>
                  )}
                </Alert>
              )}
            </div>
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}

/** What the chosen role can do (UX-AUD-033), then who may grant admin. */
function RoleHelp({ role, actor }: { role: OrgRole; actor: OrgRole | null }) {
  const t = useTranslations("teamPage");
  return (
    <>
      {t.has(`roleHelp.${role}`) ? t(`roleHelp.${role}`) : null} {actor === "owner" ? t("member.roleHelpOwner") : t("member.roleHelpAdmin")}
    </>
  );
}

/* ── Ownership transfer ──────────────────────────────────────────────────── */

function TransferDialog({ orgId, open, onOpenChange }: { orgId: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("teamPage.transfer");
  const tc = useTranslations("teamPage");
  const toast = useToast();
  const actor = useActor(orgId);
  const members = useMembers(orgId);
  const transfer = useTransferOwnership(orgId);
  const candidates = transferCandidates(members.data ?? [], actor.selfId);
  const [target, setTarget] = useState("");
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const nameMatches = typed.trim().toLowerCase() === actor.orgName.trim().toLowerCase() && typed.trim() !== "";
  const chosen = candidates.find((m) => m.id === target);

  function close(o: boolean) {
    if (!o) {
      setTarget("");
      setTyped("");
      setError(null);
    }
    onOpenChange(o);
  }

  function submit() {
    if (!chosen || !nameMatches) return;
    setError(null);
    transfer.mutateAsync(chosen.id).then(
      () => {
        toast({ tone: "success", title: t("done", { name: chosen.user_name || tc("noName") }) });
        close(false);
      },
      (e) => setError(errorMessage(e)),
    );
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        title={t("title")}
        description={t("body")}
        footer={
          <>
            <Button variant="secondary" onClick={() => close(false)}>
              {tc("cancel")}
            </Button>
            <Button variant="danger" loading={transfer.isPending} disabled={!chosen || !nameMatches} onClick={submit}>
              {t("confirm")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {members.isPending ? (
            <SkeletonRows rows={2} />
          ) : candidates.length === 0 ? (
            <Alert tone="info" title={t("noneTitle")}>
              {t("noneBody")}
            </Alert>
          ) : (
            <>
              <Field label={t("to")} helper={t("toHelp")}>
                <Select
                  value={target}
                  onValueChange={setTarget}
                  placeholder={t("pick")}
                  options={candidates.map((m) => ({ value: m.id, label: m.user_name || (m.user_phone ? formatPhone(m.user_phone) : tc("noName")) }))}
                />
              </Field>
              <Field label={t.rich("typeName", { name: () => <bdi className="font-semibold">{actor.orgName}</bdi> })}>
                <Input autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
              </Field>
              <Alert tone="warning" title={t("afterTitle")}>
                {t("afterBody")}
              </Alert>
            </>
          )}
          {error && <Alert tone="danger" title={t("failed")}>{error}</Alert>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
