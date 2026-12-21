"use client";

/**
 * SCR-ORG-903 Compliance (FE-ORG-P3) at /w/[orgId]/settings/compliance: the organization's own compliance
 * records (the backend filters every list to the organization, FBG-082). Owners and org admins
 * (`compliance.org_view`).
 *
 * - Personal data detected in chats in the last 24 hours (counts per kind).
 * - Sanction screenings of deal-lock parties (read-only: reviewing is the platform's compliance desk).
 * - Privacy log: what happened, when, under which law — not who it was about (`details` is not shown).
 * - Erase a customer's data by phone number (cannot be undone; confirmed first). Only the owner sees the
 *   list of erasure requests (the backend refuses org admins).
 * Both lists download as CSV.
 */
import { Download, Eraser, Lock, ShieldCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Pagination } from "@/components/ui/Pagination";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Tabs, TabsContent, TabsList, TabsTrigger, useTabParam } from "@/components/ui/Tabs";
import { Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDateTime, formatNumber, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { E164, downloadPrivacyAudit, downloadScreenings, erasureRefusal, toE164 } from "@/features/admin/compliance-api";
import { COMPLIANCE_LIMIT, ERASURE_PAGE, useOrgErasures, useOrgPii, useOrgPrivacyLog, useOrgScreenings, useOrgStartErasure } from "./org-tools-api";
import { SettingsHeader, SettingsLayout } from "./parts";

const TABS = ["screenings", "privacy", "erasure"] as const;
const SCREENING_TONES: Record<string, Tone> = { clear: "success", flagged: "warning", blocked: "danger" };
const ERASURE_TONES: Record<string, Tone> = { pending: "info", processing: "info", completed: "success", failed: "danger" };

function useDate() {
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  return (v: string | null | undefined) => formatDateTime(v, { locale, timeZone });
}

export function OrgCompliancePage({ orgId }: { orgId: string }) {
  const t = useTranslations("orgTools.compliance");
  const allowed = useCapabilities().has("compliance.org_view");
  return (
    <SettingsLayout>
      <SettingsHeader orgId={orgId} icon={<ShieldCheck />} title={t("title")} subtitle={t("subtitle")} />
      {allowed ? <ComplianceScreen orgId={orgId} /> : <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} />}
    </SettingsLayout>
  );
}

function ComplianceScreen({ orgId }: { orgId: string }) {
  const t = useTranslations("orgTools.compliance");
  const [tab, setTab] = useTabParam(TABS);
  return (
    <>
      <PiiCard orgId={orgId} />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label={t("tabs.label")}>
          {TABS.map((v) => (
            <TabsTrigger key={v} value={v}>
              {t(`tabs.${v}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="screenings">
          <Screenings orgId={orgId} />
        </TabsContent>
        <TabsContent value="privacy">
          <PrivacyLog orgId={orgId} />
        </TabsContent>
        <TabsContent value="erasure">
          <Erasure orgId={orgId} />
        </TabsContent>
      </Tabs>
    </>
  );
}

function PiiCard({ orgId }: { orgId: string }) {
  const t = useTranslations("orgTools.compliance.pii");
  const ta = useTranslations("admin.compliance.privacy.pattern");
  const locale = useLocale() as AppLocale;
  const q = useOrgPii(orgId);
  return (
    <Card>
      <CardHeader level={2} title={t("title")} description={t("body")} />
      <div className="px-4 pb-4">
        {q.isPending ? (
          <SkeletonRows rows={2} />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : q.data.length === 0 ? (
          <p className="text-sm text-muted">{t("none")}</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {q.data.map(([pattern, count]) => (
              <li key={pattern} className="rounded-control border border-default px-3 py-1.5 text-sm">
                <span className="text-muted">{ta.has(pattern) ? ta(pattern) : pattern.replace(/_/g, " ")}</span>{" "}
                <span className="font-semibold text-default">{formatNumber(count, { locale })}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

function DownloadButton({ onDownload, label }: { onDownload: () => Promise<void>; label: string }) {
  const t = useTranslations("orgTools.compliance");
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="secondary"
      size="sm"
      icon={<Download aria-hidden className="size-4" />}
      loading={busy}
      onClick={() => {
        setBusy(true);
        onDownload()
          .catch((e) => toast({ tone: "error", title: t("downloadFailed"), description: errorMessage(e) }))
          .finally(() => setBusy(false));
      }}
    >
      {label}
    </Button>
  );
}

function Screenings({ orgId }: { orgId: string }) {
  const t = useTranslations("orgTools.compliance.screenings");
  const ta = useTranslations("admin.compliance");
  const date = useDate();
  const q = useOrgScreenings(orgId);
  return (
    <Card>
      <CardHeader
        level={2}
        title={t("title")}
        description={t("body")}
        actions={<DownloadButton label={t("download")} onDownload={() => downloadScreenings({ status: "", from: "", org: "" })} />}
      />
      <div className="px-4 pb-4">
        {q.isPending ? (
          <SkeletonRows rows={3} />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : q.data.length === 0 ? (
          <EmptyState icon={<ShieldCheck />} title={t("empty.title")} description={t("empty.body")} />
        ) : (
          <>
            <ul className="divide-y divide-[var(--ds-border-default)]">
              {q.data.map((s) => (
                <li key={s.screening_id} className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:justify-between">
                  <span className="min-w-0">
                    <span className="block break-words font-medium text-default">{s.screened_name}</span>
                    <span className="text-xs text-muted">
                      {s.list_source} · {ta.has(`match.${s.match_type}`) ? ta(`match.${s.match_type}`) : s.match_type} · {t("risk", { score: s.risk_score })}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <StatusBadge tone={SCREENING_TONES[s.status] ?? "neutral"} label={ta.has(`status.${s.status}`) ? ta(`status.${s.status}`) : s.status} />
                    <span className="text-xs text-muted">{date(s.screened_at)}</span>
                  </span>
                </li>
              ))}
            </ul>
            {q.data.length >= COMPLIANCE_LIMIT && <p className="mt-2 text-xs text-muted">{t("limit", { count: COMPLIANCE_LIMIT })}</p>}
          </>
        )}
      </div>
    </Card>
  );
}

function PrivacyLog({ orgId }: { orgId: string }) {
  const t = useTranslations("orgTools.compliance.privacy");
  const ta = useTranslations("admin.compliance.privacy.action");
  const date = useDate();
  const q = useOrgPrivacyLog(orgId);
  return (
    <Card>
      <CardHeader
        level={2}
        title={t("title")}
        description={t("body")}
        actions={<DownloadButton label={t("download")} onDownload={() => downloadPrivacyAudit({ action: "", jurisdiction: "", org: "" })} />}
      />
      <div className="px-4 pb-4">
        {q.isPending ? (
          <SkeletonRows rows={3} />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : q.data.length === 0 ? (
          <EmptyState icon={<ShieldCheck />} title={t("empty.title")} description={t("empty.body")} />
        ) : (
          <>
            <ul className="divide-y divide-[var(--ds-border-default)]">
              {q.data.map((r) => (
                <li key={r.id} className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:justify-between">
                  <span className="font-medium text-default">{ta.has(r.action) ? ta(r.action) : r.action}</span>
                  <span className="text-xs text-muted">
                    {[r.regulation, r.jurisdiction].filter(Boolean).join(" · ")}
                    {r.regulation || r.jurisdiction ? " · " : ""}
                    {date(r.created_at)}
                  </span>
                </li>
              ))}
            </ul>
            {q.data.length >= COMPLIANCE_LIMIT && <p className="mt-2 text-xs text-muted">{t("limit", { count: COMPLIANCE_LIMIT })}</p>}
          </>
        )}
      </div>
    </Card>
  );
}

function Erasure({ orgId }: { orgId: string }) {
  const { data: session } = useSession();
  const owner = session?.memberships.find((m) => m.organization.id === orgId)?.role === "owner";
  return (
    <div className="space-y-4">
      <EraseForm orgId={orgId} />
      {owner && <ErasureRequests orgId={orgId} />}
    </div>
  );
}

function EraseForm({ orgId }: { orgId: string }) {
  const t = useTranslations("orgTools.compliance.erase");
  const ta = useTranslations("admin.compliance.privacy.erasure");
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const start = useOrgStartErasure(orgId);
  const [phone, setPhone] = useState("");
  const [tried, setTried] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const e164 = toE164(phone);
  const invalid = !E164.test(e164);

  function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!invalid) setConfirm(true);
  }

  function failure(err: unknown) {
    const refusal = erasureRefusal(toApiError(err).code);
    return refusal ? ta(`refused.${refusal}`) : errorMessage(err);
  }

  return (
    <Card>
      <CardHeader level={2} title={t("title")} description={t("body")} />
      <form onSubmit={submit} className="space-y-3 px-4 pb-4" noValidate>
        <Field label={ta("phone")} helper={ta("phoneHelp")} error={tried && invalid ? ta("phoneInvalid") : undefined} required>
          <Input dir="ltr" type="tel" inputMode="tel" autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} className="max-w-xs" />
        </Field>
        <Button type="submit" variant="danger" icon={<Eraser aria-hidden className="size-4" />}>
          {t("submit")}
        </Button>
      </form>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={ta("confirmTitle", { phone: e164 })}
        description={ta("confirmBody")}
        confirmLabel={ta("confirm")}
        destructive
        onConfirm={() =>
          start.mutateAsync(e164).then(
            () => {
              toast({ tone: "success", title: t("started") });
              setPhone("");
              setTried(false);
            },
            (err) => toast({ tone: "error", title: t("failed"), description: failure(err) }),
          )
        }
      />
    </Card>
  );
}

function ErasureRequests({ orgId }: { orgId: string }) {
  const t = useTranslations("orgTools.compliance.requests");
  const ta = useTranslations("admin.compliance.privacy.erasure.state");
  const date = useDate();
  const [page, setPage] = useState(1);
  const q = useOrgErasures(orgId, page, true);
  return (
    <Card>
      <CardHeader level={2} title={t("title")} description={t("body")} />
      <div className="px-4 pb-4">
        {q.isPending ? (
          <SkeletonRows rows={2} />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : q.data.results.length === 0 ? (
          <p className="text-sm text-muted">{t("empty")}</p>
        ) : (
          <>
            <ul className="divide-y divide-[var(--ds-border-default)]">
              {q.data.results.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span className="text-muted">{t("requested", { date: date(r.requested_at) })}</span>
                  <span className="flex items-center gap-2">
                    <StatusBadge tone={ERASURE_TONES[r.status] ?? "neutral"} label={ta.has(r.status) ? ta(r.status) : r.status} />
                    {r.completed_at && <span className="text-xs text-muted">{t("completed", { date: date(r.completed_at) })}</span>}
                  </span>
                </li>
              ))}
            </ul>
            <Pagination page={page} pageSize={ERASURE_PAGE} total={q.data.count} onPage={setPage} />
          </>
        )}
      </div>
    </Card>
  );
}
