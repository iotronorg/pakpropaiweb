"use client";

/**
 * SCR-ADM-002 Users (FE-ADMIN-002): find any account by phone or name, filter by account type and
 * status; open one; create one (SCR-ADM-004, `admin.users.write`). Filters live in the URL. The backend
 * answers every match at once (FBG-106), so status and paging are done here.
 */
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate, formatNumber, formatPhone, formatRelative, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { Pager } from "./Pager";
import { CreateUserDialog } from "./UserDialogs";
import { ACCOUNT_TYPES, pagesOf, readUserFilters, USERS_PAGE_SIZE, useCreateUser, userFilterQuery, useUsers, type UserFilters, type UserList } from "./users-api";

const ALL = "all";

function UserLink({ user, children }: { user: UserList; children: React.ReactNode }) {
  return (
    <Link
      href={`/admin/users/${encodeURIComponent(user.id)}`}
      className="block min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      {children}
    </Link>
  );
}

export function UserBadges({ user }: { user: Pick<UserList, "role" | "is_active"> & { platform_role?: string | null } }) {
  const t = useTranslations("admin");
  return (
    <span className="flex flex-wrap gap-1">
      <StatusBadge tone="neutral" label={t(`accountType.${user.role ?? "client"}`)} />
      {user.role === "admin" && <StatusBadge tone="brand" label={user.platform_role && t.has(`role.${user.platform_role}`) ? t(`role.${user.platform_role}` as "role.none") : t("role.none")} />}
      {user.is_active === false && <StatusBadge tone="danger" label={t("users.inactive")} />}
    </span>
  );
}

export function UsersPage() {
  const t = useTranslations("admin.users");
  const tt = useTranslations("admin.accountType");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const canWrite = useCan("admin.users.write");
  const filters = readUserFilters(search);
  const users = useUsers(filters);
  const create = useCreateUser();
  const [creating, setCreating] = useState(false);
  const [text, setText] = useState(filters.q);

  function update(next: Partial<UserFilters>) {
    router.replace(`${pathname}${userFilterQuery({ ...filters, page: 1, ...next })}`);
  }

  // Search as the person types, after a short pause.
  useEffect(() => {
    if (text.trim() === filters.q) return;
    const id = setTimeout(() => router.replace(`${pathname}${userFilterQuery({ ...filters, q: text.trim(), page: 1 })}`), 350);
    return () => clearTimeout(id);
  }, [text, filters, pathname, router]);

  const columns = useMemo<ColumnDef<UserList>[]>(
    () => [
      {
        id: "person",
        header: t("col.person"),
        enableSorting: false,
        cell: ({ row }) => (
          <UserLink user={row.original}>
            <bdi className="block truncate font-medium text-default hover:underline">{row.original.name || t("noName")}</bdi>
            <span className="block text-xs text-subtle" dir="ltr">
              {formatPhone(row.original.phone)}
            </span>
          </UserLink>
        ),
      },
      { id: "type", header: t("col.type"), enableSorting: false, cell: ({ row }) => <UserBadges user={row.original} /> },
      {
        id: "mfa",
        header: t("col.mfa"),
        enableSorting: false,
        cell: ({ row }) => <span className="text-sm text-muted">{row.original.mfa_enabled ? t("mfaOn") : t("mfaOff")}</span>,
      },
      {
        id: "joined",
        header: t("col.joined"),
        enableSorting: false,
        cell: ({ row }) => <span className="text-sm text-muted">{formatDate(row.original.date_joined, { locale, timeZone })}</span>,
      },
      {
        id: "active",
        header: t("col.lastActive"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-muted">{row.original.last_active ? formatRelative(row.original.last_active, { locale, timeZone }) : t("never")}</span>
        ),
      },
    ],
    [t, locale, timeZone],
  );

  const result = users.data
    ? { rows: users.data.results as UserList[], total: users.data.count, page: filters.page, pages: pagesOf(users.data.count, USERS_PAGE_SIZE) }
    : null;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
        </div>
        {canWrite && (
          <Button icon={<Plus aria-hidden className="size-4" />} onClick={() => setCreating(true)}>
            {t("create")}
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t("search")} helper={t("searchHelp")}>
          <Input type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={100} />
        </Field>
        <Field label={t("filter.type")}>
          <Select
            value={filters.type || ALL}
            onValueChange={(v) => update({ type: v === ALL ? "" : v })}
            options={[{ value: ALL, label: t("filter.allTypes") }, ...ACCOUNT_TYPES.map((a) => ({ value: a, label: tt(a) }))]}
          />
        </Field>
        <Field label={t("filter.status")}>
          <Select
            value={filters.status || ALL}
            onValueChange={(v) => update({ status: v === ALL ? "" : (v as UserFilters["status"]) })}
            options={[
              { value: ALL, label: t("filter.anyStatus") },
              { value: "active", label: t("filter.active") },
              { value: "inactive", label: t("filter.inactive") },
            ]}
          />
        </Field>
      </div>

      {result && (
        <p className="text-sm text-muted" aria-live="polite">
          {t("count", { count: result.total, shown: formatNumber(result.total, { locale }) })}
        </p>
      )}

      <DataTable
        caption={t("caption")}
        data={result?.rows ?? []}
        columns={columns}
        getRowId={(u) => u.id}
        loading={users.isPending}
        error={users.error}
        onRetry={() => void users.refetch()}
        empty={<EmptyState title={filters.q || filters.type || filters.status ? t("emptyFiltered") : t("empty")} />}
        renderCard={(u) => (
          <UserLink user={u}>
            <bdi className="block font-medium text-default">{u.name || t("noName")}</bdi>
            <span className="block text-xs text-subtle" dir="ltr">
              {formatPhone(u.phone)}
            </span>
            <span className="mt-1 block">
              <UserBadges user={u} />
            </span>
          </UserLink>
        )}
      />

      {result && <Pager page={result.page} pages={result.pages} onPage={(p) => update({ page: p })} />}

      {/* Mounted while open, so each new account starts from an empty form. */}
      {canWrite && creating && (
        <CreateUserDialog
          open={creating}
          onOpenChange={setCreating}
          create={(v) => create.mutateAsync(v)}
          onCreated={(u) => router.push(`/admin/users/${encodeURIComponent(u.id)}`)}
        />
      )}
    </div>
  );
}
