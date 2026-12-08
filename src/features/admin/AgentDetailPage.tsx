"use client";

/**
 * SCR-ADM-009 Agent (FE-ADMIN-003): the application or profile — contact, organization, licence, areas,
 * status with the rejection reason — and lead figures (`agents/{id}/stats/`). Approve / reject for
 * `admin.agents.approve`. Not offered: editing the profile and the Companies House check (the backend
 * check works only on the caller's own organization — FBG-108). National ID and tax numbers are left out.
 */
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton, SkeletonRows } from "@/components/ui/Skeleton";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { toApiError } from "@/lib/api/errors";
import { formatDate, formatNumber, formatPhone, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { AgentDecision, AgentStatusBadge } from "./AgentsPage";
import { useAgent, useAgentStats } from "./orgs-api";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 px-4 py-3 sm:grid-cols-3 sm:gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-sm text-default sm:col-span-2">{children}</dd>
    </div>
  );
}

const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "") : []);

export function AgentDetailPage({ id }: { id: number }) {
  const t = useTranslations("admin.agent");
  const ta = useTranslations("admin.agents");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const canDecide = useCan("admin.agents.approve");
  const agent = useAgent(id);
  const approved = agent.data?.registration_status === "approved";
  const stats = useAgentStats(id, approved);
  const [notice, setNotice] = useState<string | null>(null);

  const back = (
    <Link href="/admin/agents" className="inline-flex items-center gap-1 text-sm text-muted hover:text-default hover:underline">
      <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
      {t("back")}
    </Link>
  );

  if (agent.isPending) {
    return (
      <div className="mx-auto max-w-4xl space-y-3" aria-busy="true">
        {back}
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (agent.isError) {
    return (
      <div className="mx-auto max-w-4xl space-y-3">
        {back}
        {toApiError(agent.error).status === 404 ? (
          <div>
            <h1 className="text-xl font-semibold text-default">{t("missing")}</h1>
            <p className="mt-1 text-sm text-muted">{t("missingBody")}</p>
          </div>
        ) : (
          <ErrorState headingLevel={1} error={agent.error} onRetry={() => void agent.refetch()} />
        )}
      </div>
    );
  }

  const a = agent.data;
  const cities = list(a.cities);
  const areas = list(a.areas);
  const specialisms = list(a.specializations);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {back}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-default">
            <bdi>{a.name || ta("noName")}</bdi>
          </h1>
          <p className="mt-1 text-sm text-muted" dir="ltr">
            {formatPhone(a.phone)}
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            <AgentStatusBadge status={a.registration_status} />
          </div>
        </div>
        {canDecide && <AgentDecision agent={a} onDone={setNotice} size="md" />}
      </header>

      {notice && (
        <p role="status" className="rounded-card border border-default bg-surface px-4 py-3 text-sm text-default">
          {notice}
        </p>
      )}
      {a.registration_status === "rejected" && (
        <Alert tone="warning" title={t("rejectedTitle")}>
          {a.rejection_reason ? t("rejectedReason", { reason: a.rejection_reason }) : t("rejectedNoReason")}
        </Alert>
      )}

      <Card>
        <CardHeader title={t("profile")} level={2} />
        <dl className="divide-y divide-default">
          <Row label={t("organization")}>
            {a.organization ? (
              <Link href={`/admin/organizations/${encodeURIComponent(a.organization)}`} className="hover:underline">
                <bdi>{a.organization_name || a.organization}</bdi>
              </Link>
            ) : (
              ta("independent")
            )}
          </Row>
          <Row label={t("kind")}>{t(`employment.${a.employment_type ?? "internal"}`)}</Row>
          <Row label={t("licence")}>{a.license_number ? <span dir="ltr">{a.license_number}</span> : t("none")}</Row>
          <Row label={t("email")}>{a.email || a.user_email ? <span dir="ltr">{a.email || a.user_email}</span> : t("none")}</Row>
          <Row label={t("whatsapp")}>{a.whatsapp_number ? <span dir="ltr">{formatPhone(a.whatsapp_number)}</span> : t("none")}</Row>
          <Row label={t("company")}>{[a.company_name, a.designation].filter(Boolean).join(" · ") || t("none")}</Row>
          <Row label={t("areas")}>{[...cities, ...areas].join(" · ") || t("none")}</Row>
          {specialisms.length > 0 && <Row label={t("specialisms")}>{specialisms.join(" · ")}</Row>}
          {a.bio && <Row label={t("bio")}>{a.bio}</Row>}
          <Row label={t("applied")}>{formatDate(a.joined_at, { locale, timeZone })}</Row>
        </dl>
      </Card>

      {approved && (
        <Card>
          <CardHeader title={t("leads")} level={2} />
          {stats.isPending ? (
            <SkeletonRows rows={2} />
          ) : stats.isError ? (
            <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />
          ) : (
            <dl className="grid grid-cols-2 gap-px bg-[var(--ds-border-default)] sm:grid-cols-4">
              {(
                [
                  ["total", formatNumber(stats.data.total_leads, { locale })],
                  ["closed", formatNumber(stats.data.closed_leads, { locale })],
                  ["conversion", `${formatNumber(stats.data.conversion_rate, { locale })} %`],
                  [
                    "response",
                    stats.data.avg_response_time_hours == null
                      ? "—"
                      : t("hours", { hours: formatNumber(stats.data.avg_response_time_hours, { locale, maximumFractionDigits: 1 }) }),
                  ],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="bg-surface px-4 py-3">
                  <dt className="text-sm text-muted">{t(`stat.${k}`)}</dt>
                  <dd className="mt-1 text-xl font-semibold text-default">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </Card>
      )}
    </div>
  );
}
