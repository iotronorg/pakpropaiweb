"use client";

/**
 * SCR-ADM-007 Organization (FE-ADMIN-003): profile, owner, size, members (FE-ADMIN-010) and — for
 * `admin.orgs.write` — edit the profile, mark verified, suspend or reactivate with a reason (audited),
 * make an org admin the owner (FE-ADMIN-010, FBG-108; the previous owner stays as an admin), and its
 * feature switches (same rules as the owner's Features page: platform-only features can be switched
 * off or reset, never on). Plan changes and delete are not offered (billing; irreversible).
 */
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent, ConfirmDialog } from "@/components/ui/Dialog";
import { ReasonDialog } from "./UserDialogs";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Skeleton, SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { FeatureList } from "@/features/settings/FeaturesPage";
import { ownMessage, toApiError } from "@/lib/api/errors";
import { formatDate, formatNumber, formatPhone, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { OrgStatus, useOrgWords } from "./OrganizationsPage";
import { Pager } from "./Pager";
import {
  ADMIN_PAGE_SIZE,
  canReceiveOwnership,
  useEditOrganization,
  useOrgFeatureChange,
  useOrgFeaturesAdmin,
  useOrgMembers,
  useOrganization,
  useSetOrgActive,
  useTransferOwnership,
  type AdminOrgMember,
  type OrgProfileInput,
  type OrganizationDetail,
} from "./orgs-api";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 px-4 py-3 sm:grid-cols-3 sm:gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-sm text-default sm:col-span-2">{children}</dd>
    </div>
  );
}

export function OrganizationDetailPage({ id }: { id: string }) {
  const t = useTranslations("admin.org");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const canWrite = useCan("admin.orgs.write");
  const words = useOrgWords();
  const org = useOrganization(id);
  const setActive = useSetOrgActive(id);
  const edit = useEditOrganization(id);
  const [open, setOpen] = useState<null | "edit" | "suspend" | "activate" | "verify">(null);
  const [notice, setNotice] = useState<string | null>(null);

  const back = (
    <Link href="/admin/organizations" className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default hover:underline">
      <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
      {t("back")}
    </Link>
  );

  if (org.isPending) {
    return (
      <div className="mx-auto max-w-4xl space-y-3" aria-busy="true">
        {back}
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (org.isError) {
    return (
      <div className="mx-auto max-w-4xl space-y-3">
        {back}
        {toApiError(org.error).status === 404 ? (
          <div>
            <h1 className="text-xl font-semibold text-default">{t("missing")}</h1>
            <p className="mt-1 text-sm text-muted">{t("missingBody")}</p>
          </div>
        ) : (
          <ErrorState headingLevel={1} error={org.error} onRetry={() => void org.refetch()} />
        )}
      </div>
    );
  }

  const o = org.data;
  const active = o.is_active !== false;
  const close = (next: boolean) => !next && setOpen(null);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {back}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-default">
            <bdi>{o.name}</bdi>
          </h1>
          <p className="mt-1 text-sm text-muted">
            {words.type(o.org_type)} · {o.country || "—"} · {t("plan", { plan: words.plan(o.plan) })}
          </p>
          <div className="mt-2">
            <OrgStatus org={o} />
          </div>
        </div>
        {canWrite && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setOpen("edit")}>
              {t("edit")}
            </Button>
            <Button variant="secondary" onClick={() => setOpen("verify")}>
              {o.is_verified ? t("unverify") : t("verify")}
            </Button>
            {active ? (
              <Button variant="danger" onClick={() => setOpen("suspend")}>
                {t("suspend")}
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setOpen("activate")}>
                {t("activate")}
              </Button>
            )}
          </div>
        )}
      </header>

      {notice && (
        <p role="status" className="rounded-card border border-default bg-surface px-4 py-3 text-sm text-default">
          {notice}
        </p>
      )}
      {!active && <Alert tone="warning" title={t("suspendedTitle")}>{t("suspendedBody")}</Alert>}

      <Card>
        <CardHeader title={t("profile")} level={2} />
        <dl className="divide-y divide-default">
          <Row label={t("owner")}>
            {o.admin_user ? (
              <Link href={`/admin/users/${encodeURIComponent(o.admin_user)}`} className="hover:underline">
                <bdi>{o.admin_name || t("noName")}</bdi>
                {o.admin_phone && (
                  <span className="ms-2 text-muted" dir="ltr">
                    {formatPhone(o.admin_phone)}
                  </span>
                )}
              </Link>
            ) : (
              t("none")
            )}
          </Row>
          <Row label={t("phone")}>{o.phone ? <span dir="ltr">{formatPhone(o.phone)}</span> : t("none")}</Row>
          <Row label={t("email")}>{o.email ? <span dir="ltr">{o.email}</span> : t("none")}</Row>
          <Row label={t("website")}>{o.website ? <span dir="ltr">{o.website}</span> : t("none")}</Row>
          <Row label={t("place")}>{[o.city, o.address].filter(Boolean).join(" · ") || t("none")}</Row>
          <Row label={t("licence")}>{o.license_number ? <span dir="ltr">{o.license_number}</span> : t("none")}</Row>
          <Row label={t("created")}>{formatDate(o.created_at, { locale, timeZone })}</Row>
        </dl>
      </Card>

      <Card>
        <CardHeader title={t("size")} level={2} />
        <dl className="grid grid-cols-3 divide-x divide-default rtl:divide-x-reverse">
          {(
            [
              ["agents", o.agent_count],
              ["listings", o.property_count],
              ["leads", o.lead_count],
            ] as const
          ).map(([k, n]) => (
            <div key={k} className="px-4 py-3">
              <dt className="text-sm text-muted">{t(`count.${k}`)}</dt>
              <dd className="mt-1 text-xl font-semibold text-default">{formatNumber(n, { locale })}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Members org={o} canTransfer={canWrite} onNotice={setNotice} />

      {canWrite && <Features id={id} />}

      {open === "edit" && <EditOrgDialog org={o} onOpenChange={close} save={(v) => edit.mutateAsync(v).then(() => setNotice(t("saved")))} />}
      <ConfirmDialog
        open={open === "verify"}
        onOpenChange={close}
        title={o.is_verified ? t("unverifyTitle", { name: o.name }) : t("verifyTitle", { name: o.name })}
        description={o.is_verified ? t("unverifyBody") : t("verifyBody")}
        confirmLabel={o.is_verified ? t("unverify") : t("verify")}
        onConfirm={() => edit.mutateAsync({ is_verified: !o.is_verified }).then(() => setNotice(t("saved")))}
      />
      <ReasonDialog
        open={open === "suspend"}
        onOpenChange={close}
        title={t("suspendTitle", { name: o.name })}
        description={t("suspendBody")}
        submitLabel={t("suspend")}
        destructive
        onConfirm={(reason) => setActive.mutateAsync({ active: false, reason }).then(() => setNotice(t("suspendedNotice")))}
      />
      <ReasonDialog
        open={open === "activate"}
        onOpenChange={close}
        title={t("activateTitle", { name: o.name })}
        description={t("activateBody")}
        submitLabel={t("activate")}
        onConfirm={(reason) => setActive.mutateAsync({ active: true, reason }).then(() => setNotice(t("activatedNotice")))}
      />
    </div>
  );
}

/** Members, active first; org admins can be made owner by `admin.orgs.write` (FE-ADMIN-010). */
function Members({ org, canTransfer, onNotice }: { org: OrganizationDetail; canTransfer: boolean; onNotice: (text: string) => void }) {
  const t = useTranslations("admin.org");
  const tr = useTranslations("workspace.orgRole");
  const te = useTranslations("admin.agent.employment");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const id = String(org.id);
  const [page, setPage] = useState(1);
  const members = useOrgMembers(id, page);
  const transfer = useTransferOwnership(id);
  const [target, setTarget] = useState<AdminOrgMember | null>(null);
  const name = (m: AdminOrgMember) => m.user_name || t("noName");
  const role = (r: string) => (tr.has(r) ? tr(r) : r);
  const employment = (e: string) => (te.has(e) ? te(e) : e);

  let body: ReactNode;
  if (members.isPending) body = <SkeletonRows rows={3} />;
  else if (members.isError) body = <ErrorState error={members.error} onRetry={() => void members.refetch()} />;
  else if (members.data.results.length === 0) body = <p className="px-4 py-6 text-sm text-muted">{t("members.empty")}</p>;
  else
    body = (
      <ul className="divide-y divide-default">
        {members.data.results.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-default">
                <Link href={`/admin/users/${encodeURIComponent(m.user_id)}`} className="hover:underline">
                  <bdi>{name(m)}</bdi>
                </Link>
                {m.user_phone && (
                  <span className="ms-2 font-normal text-muted" dir="ltr">
                    {formatPhone(m.user_phone)}
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {t("members.line", { role: role(m.role), employment: employment(m.employment_type), joined: formatDate(m.joined_at, { locale, timeZone }) })}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {m.role === "owner" && m.is_active && <StatusBadge tone="brand" label={tr("owner")} />}
              {!m.is_active && <StatusBadge tone="neutral" label={t("members.inactive")} />}
              {canTransfer && canReceiveOwnership(m) && (
                <Button variant="secondary" size="sm" onClick={() => setTarget(m)} aria-label={t("members.makeOwnerFor", { name: name(m) })}>
                  {t("members.makeOwner")}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    );

  const pages = members.data ? Math.max(1, Math.ceil(members.data.count / ADMIN_PAGE_SIZE)) : 1;
  return (
    <Card>
      <CardHeader title={t("members.title")} description={canTransfer ? t("members.bodyWrite") : t("members.body")} level={2} />
      {body}
      {members.data && (
        <div className="border-t border-default px-4 py-3 empty:hidden">
          <Pager page={page} pages={pages} onPage={setPage} />
        </div>
      )}
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(next) => !next && setTarget(null)}
        title={target ? t("members.transferTitle", { name: name(target), org: org.name }) : ""}
        description={t("members.transferBody")}
        confirmLabel={t("members.makeOwner")}
        onConfirm={() =>
          target && transfer.mutateAsync(Number(target.id)).then(() => onNotice(t("members.transferred", { name: name(target) })))
        }
      />
    </Card>
  );
}

function Features({ id }: { id: string }) {
  const t = useTranslations("admin.org");
  const config = useOrgFeaturesAdmin(id, true);
  const change = useOrgFeatureChange(id);
  if (config.isPending)
    return (
      <Card>
        <CardHeader title={t("features")} level={2} />
        <SkeletonRows rows={4} />
      </Card>
    );
  if (config.isError) return <ErrorState error={config.error} onRetry={() => void config.refetch()} />;
  return <FeatureList config={config.data} change={change} labels={{ title: t("features"), body: t("featuresBody"), overridden: t("featureOverridden") }} />;
}

const FIELDS = ["name", "phone", "email", "website", "city", "address", "license_number"] as const;

function EditOrgDialog({
  org,
  onOpenChange,
  save,
}: {
  org: OrganizationDetail;
  onOpenChange: (open: boolean) => void;
  save: (v: Partial<OrgProfileInput>) => Promise<unknown>;
}) {
  const t = useTranslations("admin.org");
  const tu = useTranslations("ui");
  const [values, setValues] = useState<Record<(typeof FIELDS)[number], string>>(
    () => Object.fromEntries(FIELDS.map((f) => [f, org[f] ?? ""])) as Record<(typeof FIELDS)[number], string>,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!values.name.trim()) return setFieldErrors({ name: t("nameRequired") });
    const changed = Object.fromEntries(FIELDS.filter((f) => values[f].trim() !== (org[f] ?? "")).map((f) => [f, values[f].trim()]));
    if (Object.keys(changed).length === 0) return onOpenChange(false);
    setBusy(true);
    setError(null);
    setFieldErrors({});
    try {
      await save(changed);
      onOpenChange(false);
    } catch (err) {
      const api = toApiError(err);
      const known = Object.fromEntries(Object.entries(api.fields).filter(([k]) => (FIELDS as readonly string[]).includes(k)).map(([k, v]) => [k, v[0]]));
      setFieldErrors(known);
      if (Object.keys(known).length === 0) setError(ownMessage(err) ?? tu(`error.message.${api.kind}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent
        title={t("editTitle")}
        footer={
          <>
            <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>
              {t("cancel")}
            </Button>
            <Button type="submit" form="org-edit" loading={busy}>
              {t("save")}
            </Button>
          </>
        }
      >
        <form id="org-edit" onSubmit={submit} noValidate className="space-y-4">
          {FIELDS.map((f) => (
            <Field key={f} label={t(`field.${f}`)} error={fieldErrors[f]} required={f === "name"}>
              <Input
                value={values[f]}
                dir={f === "name" || f === "city" || f === "address" ? undefined : "ltr"}
                type={f === "email" ? "email" : f === "website" ? "url" : f === "phone" ? "tel" : "text"}
                onChange={(e) => setValues((v) => ({ ...v, [f]: e.target.value }))}
              />
            </Field>
          ))}
          {error && <Alert tone="danger" title={error} />}
        </form>
      </DialogContent>
    </Dialog>
  );
}
