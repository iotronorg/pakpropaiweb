"use client";

/**
 * SCR-ADM-006 Organizations (FE-ADMIN-003, `admin.orgs.read`): every organization, newest first, 20 a
 * page; search by name, filter active/suspended (URL). Rows open the organization. Suspending is done on
 * the organization's page, where the consequence is spelled out.
 */
import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate, formatNumber, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { Pager } from "./Pager";
import { ADMIN_PAGE_SIZE, orgFilterQuery, readOrgFilters, useOrganizations, type OrgFilters, type OrganizationList } from "./orgs-api";

const ALL = "all";

/** Type and plan in words; unknown values as they come. */
export function useOrgWords() {
  const tt = useTranslations("orgProfile.orgType");
  const tp = useTranslations("home.plan.plans");
  return useMemo(
    () => ({
      type: (v?: string | null) => (v && tt.has(v) ? tt(v as "agency") : (v ?? "—")),
      plan: (v?: string | null) => (v && tp.has(v) ? tp(v as "trial") : (v ?? "—")),
    }),
    [tt, tp],
  );
}

const href = (o: Pick<OrganizationList, "id">) => `/admin/organizations/${encodeURIComponent(o.id)}`;

export function OrgStatus({ org }: { org: Pick<OrganizationList, "is_active" | "is_verified"> }) {
  const t = useTranslations("admin.orgs");
  return (
    <span className="flex flex-wrap gap-1">
      {org.is_active === false ? <StatusBadge tone="danger" label={t("suspended")} /> : <StatusBadge tone="success" label={t("active")} />}
      {org.is_verified && <StatusBadge tone="brand" label={t("verified")} />}
    </span>
  );
}

export function OrganizationsPage() {
  const t = useTranslations("admin.orgs");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const words = useOrgWords();
  const filters = readOrgFilters(search);
  const orgs = useOrganizations(filters);
  const [text, setText] = useState(filters.q);

  function update(next: Partial<OrgFilters>) {
    router.replace(`${pathname}${orgFilterQuery({ ...filters, page: 1, ...next })}`);
  }

  useEffect(() => {
    if (text.trim() === filters.q) return;
    const id = setTimeout(() => router.replace(`${pathname}${orgFilterQuery({ ...filters, q: text.trim(), page: 1 })}`), 350);
    return () => clearTimeout(id);
  }, [text, filters, pathname, router]);

  const columns = useMemo<ColumnDef<OrganizationList>[]>(
    () => [
      {
        id: "name",
        header: t("col.name"),
        enableSorting: false,
        cell: ({ row }) => (
          <Link href={href(row.original)} className="block min-w-0 font-medium text-default hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <bdi className="block truncate">{row.original.name}</bdi>
            <span className="block text-xs font-normal text-subtle">{words.type(row.original.org_type)}</span>
          </Link>
        ),
      },
      {
        id: "market",
        header: t("col.market"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-muted">
            {row.original.country || "—"}
            {row.original.city ? <bdi> · {row.original.city}</bdi> : null}
          </span>
        ),
      },
      { id: "plan", header: t("col.plan"), enableSorting: false, cell: ({ row }) => <span className="text-sm">{words.plan(row.original.plan)}</span> },
      { id: "status", header: t("col.status"), enableSorting: false, cell: ({ row }) => <OrgStatus org={row.original} /> },
      {
        id: "size",
        header: t("col.size"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-muted">
            {t("size", {
              agents: formatNumber(row.original.agent_count, { locale }),
              listings: formatNumber(row.original.property_count, { locale }),
            })}
          </span>
        ),
      },
      {
        id: "created",
        header: t("col.created"),
        enableSorting: false,
        cell: ({ row }) => <span className="text-sm text-muted">{formatDate(row.original.created_at, { locale, timeZone })}</span>,
      },
    ],
    [t, locale, timeZone, words],
  );

  const data = orgs.data;
  const pages = data ? Math.max(1, Math.ceil(data.count / ADMIN_PAGE_SIZE)) : 1;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("search")}>
          <Input type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={100} />
        </Field>
        <Field label={t("filter.status")}>
          <Select
            value={filters.status || ALL}
            onValueChange={(v) => update({ status: v === ALL ? "" : (v as OrgFilters["status"]) })}
            options={[
              { value: ALL, label: t("filter.any") },
              { value: "active", label: t("active") },
              { value: "suspended", label: t("suspended") },
            ]}
          />
        </Field>
      </div>

      {data && (
        <p className="text-sm text-muted" aria-live="polite">
          {t("count", { count: data.count, shown: formatNumber(data.count, { locale }) })}
        </p>
      )}

      <DataTable
        caption={t("caption")}
        data={data?.results ?? []}
        columns={columns}
        getRowId={(o) => o.id}
        loading={orgs.isPending}
        error={orgs.error}
        onRetry={() => void orgs.refetch()}
        empty={<EmptyState title={filters.q || filters.status ? t("emptyFiltered") : t("empty")} />}
        renderCard={(o) => (
          <Link href={href(o)} className="block space-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <bdi className="block font-medium text-default">{o.name}</bdi>
            <span className="block text-xs text-subtle">
              {words.type(o.org_type)} · {o.country || "—"} · {words.plan(o.plan)}
            </span>
            <OrgStatus org={o} />
          </Link>
        )}
      />

      {data && <Pager page={filters.page} pages={pages} onPage={(p) => update({ page: p })} />}
    </div>
  );
}
