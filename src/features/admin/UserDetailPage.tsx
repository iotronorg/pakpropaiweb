"use client";

/**
 * SCR-ADM-003 Account (FE-ADMIN-002): who this is, their organizations and roles, sign-in security, and
 * for admin accounts the platform role. Actions by capability: edit name/email, deactivate (reason,
 * ends their sessions) or reactivate, reset MFA (reason) — `admin.users.write`; change the platform
 * role — `admin.platform_roles`. Never on your own account (the backend refuses both). National ID and
 * tax numbers are left out (the matrix shows them on the person's own profile only).
 */
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { toApiError } from "@/lib/api/errors";
import { formatDate, formatDateTime, formatPhone, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import type { PlatformRole } from "@/lib/session/types";
import { EditUserDialog, PlatformRoleDialog, ReasonDialog } from "./UserDialogs";
import { UserBadges } from "./UsersPage";
import {
  membershipsOf,
  PLATFORM_ROLES,
  useDeactivate,
  useEditUser,
  useReactivate,
  useResetMfa,
  useSetPlatformRole,
  useUser,
} from "./users-api";

type Open = null | "edit" | "deactivate" | "reactivate" | "mfa" | "role";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 px-4 py-3 sm:grid-cols-3 sm:gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-sm text-default sm:col-span-2">{children}</dd>
    </div>
  );
}

export function UserDetailPage({ id }: { id: string }) {
  const t = useTranslations("admin.user");
  const ta = useTranslations("admin");
  const tw = useTranslations("workspace.orgRole");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const canWrite = useCan("admin.users.write");
  const canRoles = useCan("admin.platform_roles");
  const user = useUser(id);
  const edit = useEditUser(id);
  const deactivate = useDeactivate(id);
  const reactivate = useReactivate(id);
  const resetMfa = useResetMfa(id);
  const setRole = useSetPlatformRole(id);
  const [open, setOpen] = useState<Open>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const back = (
    <Link href="/admin/users" className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default hover:underline">
      <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
      {t("back")}
    </Link>
  );

  if (user.isPending) {
    return (
      <div className="mx-auto max-w-4xl space-y-3" aria-busy="true">
        {back}
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (user.isError) {
    const missing = toApiError(user.error).status === 404;
    return (
      <div className="mx-auto max-w-4xl space-y-3">
        {back}
        {missing ? (
          <div>
            <h1 className="text-xl font-semibold text-default">{t("missing")}</h1>
            <p className="mt-1 text-sm text-muted">{t("missingBody")}</p>
          </div>
        ) : (
          <ErrorState headingLevel={1} error={user.error} onRetry={() => void user.refetch()} />
        )}
      </div>
    );
  }

  const u = user.data;
  const self = session?.user.id === u.id;
  const name = u.name || t("noName");
  const active = u.is_active !== false;
  const memberships = membershipsOf(u);
  const platformRole = (PLATFORM_ROLES as readonly string[]).includes(u.platform_role ?? "") ? (u.platform_role as PlatformRole) : null;
  const done = (message: string) => () => setNotice(message);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {back}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-default">
            <bdi>{name}</bdi>
          </h1>
          <p className="mt-1 text-sm text-muted" dir="ltr">
            {formatPhone(u.phone)}
          </p>
          <div className="mt-2">
            <UserBadges user={u} />
          </div>
        </div>
        {canWrite && !self && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setOpen("edit")}>
              {t("edit")}
            </Button>
            {active ? (
              <Button variant="danger" onClick={() => setOpen("deactivate")}>
                {t("deactivate")}
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setOpen("reactivate")}>
                {t("reactivate")}
              </Button>
            )}
          </div>
        )}
      </header>

      {self && <Alert tone="info" title={t("self")} />}
      {notice && (
        <p role="status" className="rounded-card border border-default bg-surface px-4 py-3 text-sm text-default">
          {notice}
        </p>
      )}
      {!active && <Alert tone="warning" title={t("inactiveTitle")}>{t("inactiveBody")}</Alert>}

      <Card>
        <CardHeader title={t("account")} level={2} />
        <dl className="divide-y divide-default">
          <Row label={t("type")}>{ta(`accountType.${u.role ?? "client"}`)}</Row>
          <Row label={t("email")}>{u.email ? <span dir="ltr">{u.email}</span> : t("none")}</Row>
          <Row label={t("phoneVerified")}>{u.is_phone_verified ? t("yes") : t("no")}</Row>
          <Row label={t("joined")}>{formatDate(u.date_joined, { locale, timeZone })}</Row>
          <Row label={t("lastActive")}>{u.last_active ? formatDateTime(u.last_active, { locale, timeZone, withZone: true }) : t("never")}</Row>
        </dl>
      </Card>

      <Card>
        <CardHeader title={t("security")} level={2} />
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <p className="text-sm text-default">{u.mfa_enabled ? t("mfaOn") : t("mfaOff")}</p>
          {canWrite && !self && u.mfa_enabled && (
            <Button variant="secondary" size="sm" onClick={() => setOpen("mfa")}>
              {t("resetMfa")}
            </Button>
          )}
        </div>
      </Card>

      {u.role === "admin" && (
        <Card>
          <CardHeader title={t("platformRole")} description={t("platformRoleHelp")} level={2} />
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <p className="text-sm text-default">{platformRole ? ta(`role.${platformRole}`) : t("noPlatformRole")}</p>
            {canRoles && !self && (
              <Button variant="secondary" size="sm" onClick={() => setOpen("role")}>
                {t("changeRole")}
              </Button>
            )}
          </div>
        </Card>
      )}

      <Card>
        <CardHeader title={t("organizations")} level={2} />
        {memberships.length === 0 ? (
          <p className="px-4 py-3 text-sm text-muted">{t("noOrganizations")}</p>
        ) : (
          <ul className="divide-y divide-default">
            {memberships.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
                <Link href={`/admin/organizations/${encodeURIComponent(m.organization_id)}`} className="font-medium text-default hover:underline">
                  <bdi>{m.organization_name}</bdi>
                </Link>
                <StatusBadge tone="neutral" label={tw.has(m.role) ? tw(m.role as "owner") : m.role} />
                {m.is_primary && <StatusBadge tone="brand" label={t("primary")} />}
                <span className="text-xs text-subtle">{t("since", { date: formatDate(m.joined_at, { locale, timeZone }) })}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {open === "edit" && (
        <EditUserDialog
          open
          onOpenChange={(o) => !o && setOpen(null)}
          initial={{ name: u.name ?? "", email: u.email ?? "" }}
          save={(v) => edit.mutateAsync(v).then(done(t("saved")))}
        />
      )}
      <ReasonDialog
        open={open === "deactivate"}
        onOpenChange={(o) => !o && setOpen(null)}
        title={t("deactivateTitle", { name })}
        description={t("deactivateBody")}
        submitLabel={t("deactivate")}
        destructive
        onConfirm={(reason) => deactivate.mutateAsync(reason).then(done(t("deactivated")))}
      />
      <ReasonDialog
        open={open === "reactivate"}
        onOpenChange={(o) => !o && setOpen(null)}
        title={t("reactivateTitle", { name })}
        description={t("reactivateBody")}
        submitLabel={t("reactivate")}
        onConfirm={(reason) => reactivate.mutateAsync(reason).then(done(t("reactivated")))}
      />
      <ReasonDialog
        open={open === "mfa"}
        onOpenChange={(o) => !o && setOpen(null)}
        title={t("resetMfaTitle", { name })}
        description={t("resetMfaBody")}
        submitLabel={t("resetMfa")}
        destructive
        onConfirm={(reason) => resetMfa.mutateAsync(reason).then(done(t("mfaReset")))}
      />
      {open === "role" && (
        <PlatformRoleDialog
          open
          onOpenChange={(o) => !o && setOpen(null)}
          who={name}
          current={platformRole}
          save={(v) => setRole.mutateAsync(v).then(done(t("roleSaved")))}
        />
      )}
    </div>
  );
}
