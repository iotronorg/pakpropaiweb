"use client";

/**
 * SCR-ADM-008 Agents (FE-ADMIN-003, `admin.users.read`): applications waiting (default) and the agent
 * directory by registration status, 20 a page (URL). Approving and rejecting (`admin.agents.approve`:
 * super/ops) is offered on waiting and rejected applications; a rejection reason is sent to the
 * applicant and deactivates their account. National ID and tax numbers are never shown.
 */
import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNumber, formatPhone, formatRelative, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { Pager } from "./Pager";
import { ReasonDialog } from "./UserDialogs";
import {
  ADMIN_PAGE_SIZE,
  AGENT_STATUSES,
  agentFilterQuery,
  readAgentFilters,
  useAgents,
  useDecideAgent,
  type AgentAdmin,
  type AgentFilters,
} from "./orgs-api";

export function AgentStatusBadge({ status }: { status?: string | null }) {
  const t = useTranslations("admin.agents.status");
  const s = status ?? "pending";
  const tone = s === "approved" ? "success" : s === "rejected" ? "danger" : "warning";
  return <StatusBadge tone={tone} label={t.has(s) ? t(s as "pending") : s} />;
}

/** Approve / reject buttons with their dialogs. Shown for waiting and rejected applications. */
export function AgentDecision({ agent, onDone, size = "sm" }: { agent: AgentAdmin; onDone: (message: string) => void; size?: "sm" | "md" }) {
  const t = useTranslations("admin.agents");
  const decide = useDecideAgent();
  const [open, setOpen] = useState<null | "approve" | "reject">(null);
  const status = agent.registration_status ?? "pending";
  if (status === "approved") return null;
  const name = agent.name || formatPhone(agent.phone);
  return (
    <>
      <span className="flex flex-wrap gap-2">
        <Button size={size} onClick={() => setOpen("approve")} aria-label={t("approveFor", { name })}>
          {t("approve")}
        </Button>
        {status === "pending" && (
          <Button size={size} variant="secondary" onClick={() => setOpen("reject")} aria-label={t("rejectFor", { name })}>
            {t("reject")}
          </Button>
        )}
      </span>
      <ConfirmDialog
        open={open === "approve"}
        onOpenChange={(o) => !o && setOpen(null)}
        title={t("approveTitle", { name })}
        description={agent.organization_name ? t("approveBodyOrg", { org: agent.organization_name }) : t("approveBody")}
        confirmLabel={t("approve")}
        onConfirm={() => decide.mutateAsync({ id: agent.id, approve: true }).then(() => onDone(t("approved", { name })))}
      />
      <ReasonDialog
        open={open === "reject"}
        onOpenChange={(o) => !o && setOpen(null)}
        title={t("rejectTitle", { name })}
        description={t("rejectBody")}
        reasonHelp={t("rejectReasonHelp")}
        submitLabel={t("reject")}
        destructive
        onConfirm={(reason) => decide.mutateAsync({ id: agent.id, approve: false, reason }).then(() => onDone(t("rejected", { name })))}
      />
    </>
  );
}

const href = (a: Pick<AgentAdmin, "id">) => `/admin/agents/${a.id}`;

export function AgentsPage() {
  const t = useTranslations("admin.agents");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const canDecide = useCan("admin.agents.approve");
  const filters = readAgentFilters(search);
  const agents = useAgents(filters);
  const [notice, setNotice] = useState<string | null>(null);

  function update(next: Partial<AgentFilters>) {
    router.replace(`${pathname}${agentFilterQuery({ ...filters, page: 1, ...next })}`);
  }

  const columns = useMemo<ColumnDef<AgentAdmin>[]>(
    () => [
      {
        id: "agent",
        header: t("col.agent"),
        enableSorting: false,
        cell: ({ row }) => (
          <Link href={href(row.original)} className="block min-w-0 font-medium text-default hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <bdi className="block truncate">{row.original.name || t("noName")}</bdi>
            <span className="block text-xs font-normal text-subtle" dir="ltr">
              {formatPhone(row.original.phone)}
            </span>
          </Link>
        ),
      },
      {
        id: "org",
        header: t("col.organization"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm">
            {row.original.organization_name ? <bdi>{row.original.organization_name}</bdi> : <span className="text-muted">{t("independent")}</span>}
          </span>
        ),
      },
      {
        id: "licence",
        header: t("col.licence"),
        enableSorting: false,
        cell: ({ row }) => <span className="text-sm text-muted" dir="ltr">{row.original.license_number || "—"}</span>,
      },
      { id: "status", header: t("col.status"), enableSorting: false, cell: ({ row }) => <AgentStatusBadge status={row.original.registration_status} /> },
      {
        id: "applied",
        header: t("col.applied"),
        enableSorting: false,
        cell: ({ row }) => <span className="text-sm text-muted">{formatRelative(row.original.joined_at, { locale, timeZone })}</span>,
      },
      ...(canDecide
        ? [
            {
              id: "decide",
              header: t("col.decision"),
              enableSorting: false,
              cell: ({ row }: { row: { original: AgentAdmin } }) => <AgentDecision agent={row.original} onDone={setNotice} />,
            },
          ]
        : []),
    ],
    [t, locale, timeZone, canDecide],
  );

  const data = agents.data;
  const pages = data ? Math.max(1, Math.ceil(data.count / ADMIN_PAGE_SIZE)) : 1;
  const waiting = filters.status === "pending";

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("filter.status")}>
          <Select
            value={filters.status}
            onValueChange={(v) => update({ status: v as AgentFilters["status"] })}
            options={[...AGENT_STATUSES.map((s) => ({ value: s, label: t(`filter.${s}`) })), { value: "all", label: t("filter.all") }]}
          />
        </Field>
      </div>

      {notice && (
        <p role="status" className="rounded-card border border-default bg-surface px-4 py-3 text-sm text-default">
          {notice}
        </p>
      )}
      {data && (
        <p className="text-sm text-muted" aria-live="polite">
          {t("count", { count: data.count, shown: formatNumber(data.count, { locale }) })}
        </p>
      )}

      <DataTable
        caption={t("caption")}
        data={data?.results ?? []}
        columns={columns}
        getRowId={(a) => String(a.id)}
        loading={agents.isPending}
        error={agents.error}
        onRetry={() => void agents.refetch()}
        empty={<EmptyState title={waiting ? t("emptyWaiting") : t("empty")} />}
        renderCard={(a) => (
          <div className="space-y-2">
            <Link href={href(a)} className="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              <bdi className="block font-medium text-default">{a.name || t("noName")}</bdi>
              <span className="block text-xs text-subtle">
                <span dir="ltr">{formatPhone(a.phone)}</span> · {a.organization_name ? <bdi>{a.organization_name}</bdi> : t("independent")}
              </span>
            </Link>
            <span className="flex flex-wrap items-center gap-2">
              <AgentStatusBadge status={a.registration_status} />
              <span className="text-xs text-subtle">{formatRelative(a.joined_at, { locale, timeZone })}</span>
            </span>
            {canDecide && <AgentDecision agent={a} onDone={setNotice} />}
          </div>
        )}
      />

      {data && <Pager page={filters.page} pages={pages} onPage={(p) => update({ page: p })} />}
    </div>
  );
}
