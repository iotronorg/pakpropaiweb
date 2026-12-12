"use client";

/**
 * SCR-ADM-005 Platform admins (FE-ADMIN-002, `admin.platform_roles`): every admin account with its
 * platform role, what each role may do, and — for super admins — granting, changing or removing a role
 * (never your own; the person is signed out when an existing role changes). Admin accounts without a
 * role can't use the console until given one (SEC-ADM-001): they are listed first with a warning.
 */
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatPhone, formatRelative, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import type { PlatformRole } from "@/lib/session/types";
import { PlatformRoleDialog } from "./UserDialogs";
import { PLATFORM_ROLES, useSetPlatformRole, useUsers, type UserList } from "./users-api";

function roleOf(u: UserList): PlatformRole | null {
  return (PLATFORM_ROLES as readonly string[]).includes(u.platform_role ?? "") ? (u.platform_role as PlatformRole) : null;
}

function ChangeRole({ user, onDone }: { user: UserList; onDone: (message: string) => void }) {
  const t = useTranslations("admin.admins");
  const [open, setOpen] = useState(false);
  const save = useSetPlatformRole(user.id);
  const who = user.name || formatPhone(user.phone);
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)} aria-label={t("changeFor", { who })}>
        {t("change")}
      </Button>
      {open && (
        <PlatformRoleDialog
          open
          onOpenChange={setOpen}
          who={who}
          current={roleOf(user)}
          save={(v) => save.mutateAsync(v).then(() => onDone(t("saved", { who })))}
        />
      )}
    </>
  );
}

export function AdminsPage() {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("admin.admins");
  const ta = useTranslations("admin");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  // Admin accounts are few: one page of the most the backend sends (100) covers them; more is said below.
  const admins = useUsers({ q: "", type: "admin", status: "", page: 1 }, 100);
  const [notice, setNotice] = useState<string | null>(null);
  const rows = [...(admins.data?.results ?? [])].sort((a, b) => Number(roleOf(a) !== null) - Number(roleOf(b) !== null));
  const withoutRole = rows.filter((u) => roleOf(u) === null && u.is_active !== false).length;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </div>
      {notice && (
        <p role="status" className="rounded-card border border-default bg-surface px-4 py-3 text-sm text-default">
          {notice}
        </p>
      )}
      {admins.data && admins.data.count > admins.data.results.length && (
        <Alert tone="info" title={t("more", { shown: admins.data.results.length, count: admins.data.count })} />
      )}
      {withoutRole > 0 && (
        <Alert tone="warning" title={t("withoutRole", { count: withoutRole })}>
          {t("withoutRoleBody")}
        </Alert>
      )}

      <Card>
        <CardHeader title={t("list")} level={2} />
        {admins.isPending ? (
          <div className="p-4" aria-busy="true">
            <SkeletonRows rows={3} />
          </div>
        ) : admins.isError ? (
          <ErrorState error={admins.error} onRetry={() => void admins.refetch()} />
        ) : rows.length === 0 ? (
          <p className="px-4 py-3 text-sm text-muted">{t("empty")}</p>
        ) : (
          <ul className="divide-y divide-default">
            {rows.map((u) => {
              const role = roleOf(u);
              const self = session?.user.id === u.id;
              return (
                <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                  <Link href={`/admin/users/${encodeURIComponent(u.id)}`} className="w-full min-w-0 hover:underline sm:w-auto sm:flex-1">
                    <bdi className="block truncate text-sm font-medium text-default">{u.name || ta("users.noName")}</bdi>
                    <span className="block whitespace-nowrap text-xs text-subtle" dir="ltr">
                      {formatPhone(u.phone)}
                    </span>
                  </Link>
                  <span className="flex flex-wrap items-center gap-1">
                    <StatusBadge tone={role ? "brand" : "warning"} label={role ? ta(`role.${role}`) : ta("role.none")} />
                    {u.is_active === false && <StatusBadge tone="danger" label={ta("users.inactive")} />}
                    {!u.mfa_enabled && <StatusBadge tone="neutral" label={t("noMfa")} />}
                    {self && <StatusBadge tone="neutral" label={t("you")} />}
                  </span>
                  <span className="text-xs text-subtle">
                    {u.last_active ? t("lastActive", { when: formatRelative(u.last_active, { locale, timeZone }) }) : ta("users.never")}
                  </span>
                  {!self && <ChangeRole user={u} onDone={setNotice} />}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader title={t("rolesTitle")} description={t("rolesBody")} level={2} />
        <dl className="divide-y divide-default">
          {PLATFORM_ROLES.map((r) => (
            <div key={r} className="grid gap-1 px-4 py-3 sm:grid-cols-3 sm:gap-4">
              <dt className="text-sm font-medium text-default">{ta(`role.${r}`)}</dt>
              <dd className="text-sm text-muted sm:col-span-2">{ta(`platformRole.help.${r}`)}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
