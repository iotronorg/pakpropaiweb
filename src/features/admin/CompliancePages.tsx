"use client";

/**
 * FE-ADMIN-006 compliance desk (`admin.compliance`: super and compliance admins): SCR-ADM-030 AML screenings
 * (list, one screening, CSV), SCR-ADM-031 sanctions list (add, remove after confirming) and SCR-ADM-032 privacy
 * operations (PII detections in the last 24 hours, the privacy audit log with CSV, erasure requests: start one
 * after typing the phone number again, and follow its status). Replaces the legacy compliance pages.
 *
 * Personal data stays out: the audit's subject is a hash and only the request id is read from `details`;
 * screened names and the first 4 characters of ID numbers are what the backend lists. Backend session 49:
 * flagged and blocked screenings are reviewed (clear or blocked, with a note; FBG-113), both CSVs follow the
 * filters (FBG-114), erasure refusals come by code (FBG-115), erasure requests are listed (FBG-116), sanction
 * changes are audited (FBG-117).
 */
import type { ColumnDef } from "@tanstack/react-table";
import { Download } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { RadioGroup } from "@/components/ui/Choice";
import { DataTable } from "@/components/ui/DataTable";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { ownMessage, toApiError } from "@/lib/api/errors";
import { formatDateTime, formatNumber, formatPhone, formatRelative, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import {
  AUDIT_ACTIONS,
  E164,
  ERASURE_PAGE,
  ERASURE_STATES,
  MAX_NOTE,
  NOT_FLAGGED,
  REVIEW_OUTCOMES,
  canReview,
  ID_TYPES,
  LIST_LIMIT,
  LIST_SOURCES,
  MAX_NAME,
  RISK_LEVELS,
  SCREENING_STATUSES,
  downloadPrivacyAudit,
  downloadScreenings,
  erasureRefusal,
  erasureSteps,
  isUuid,
  readAuditFilters,
  readErasureFilters,
  readScreeningFilters,
  requestIdOf,
  toE164,
  useAddSanction,
  useErasure,
  useErasureRequests,
  usePiiSummary,
  usePrivacyAudit,
  useRemoveSanction,
  useReviewScreening,
  useSanctions,
  useScreening,
  useScreenings,
  useStartErasure,
  type PrivacyAuditEntry,
  type ReviewOutcome,
  type RtbfRow,
  type SanctionRecord,
  type ScreeningResult,
  type ScreeningResultDetail,
} from "./compliance-api";
import { OrgPicker } from "./OrgPicker";
import { Pager } from "./Pager";

/* ── Shared ───────────────────────────────────────────────────────────────── */

function Header({ title, subtitle, children }: { title: string; subtitle: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold text-default">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

function Notice({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "danger" }) {
  return (
    <p role={tone === "danger" ? "alert" : "status"} className={tone === "danger" ? "rounded-card border border-danger-border bg-surface px-4 py-3 text-sm text-danger-fg" : "rounded-card border border-default bg-surface px-4 py-3 text-sm text-default"}>
      {children}
    </p>
  );
}

function Code({ children }: { children: ReactNode }) {
  return (
    <span dir="ltr" className="break-all font-mono text-xs">
      {children}
    </span>
  );
}

/** Replace some address parameters, dropping empty ones. */
function useSetParams() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  return (next: Record<string, string | null>) => {
    const q = new URLSearchParams(search.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    const s = q.toString();
    router.replace(`${pathname}${s ? `?${s}` : ""}`);
  };
}

/** A CSV download button that says in words when the file couldn't be made. */
function DownloadButton({ label, run }: { label: string; run: () => Promise<void> }) {
  const tu = useTranslations("ui");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="secondary"
        loading={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await run();
          } catch (e) {
            setError(ownMessage(e) ?? tu(`error.message.${toApiError(e).kind}`));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Download aria-hidden className="size-4" />
        {label}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-danger-fg">
          {error}
        </p>
      )}
    </div>
  );
}

const STATUS_TONE: Record<string, Tone> = { clear: "success", flagged: "warning", blocked: "danger" };
const RISK_TONE: Record<string, Tone> = { high: "danger", medium: "warning", low: "neutral" };

function ScreeningStatus({ status, reviewed = false }: { status: string; reviewed?: boolean }) {
  const t = useTranslations("admin.compliance.status");
  const badge = <StatusBadge tone={STATUS_TONE[status] ?? "neutral"} label={t.has(status) ? t(status as "clear") : status} />;
  if (!reviewed) return badge;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {badge}
      <StatusBadge tone="info" label={t("reviewed")} />
    </span>
  );
}

function Score({ value }: { value: number }) {
  const locale = useLocale() as AppLocale;
  const tone: Tone = value >= 70 ? "danger" : value >= 40 ? "warning" : "neutral";
  return <StatusBadge tone={tone} label={formatNumber(value, { locale })} />;
}

function useMatchLabel() {
  const t = useTranslations("admin.compliance.match");
  return (m: string) => (m ? (t.has(m) ? t(m as "exact") : m) : "—");
}

function useSourceLabel() {
  const t = useTranslations("admin.compliance.source");
  return (s: string) => (s ? (t.has(s) ? t(s as "OFAC") : s) : "—");
}

/** An ID number as the backend keeps it: the first 4 characters only. */
function IdPrefix({ prefix }: { prefix: string }) {
  if (!prefix) return <span className="text-subtle">—</span>;
  return <Code>{prefix}…</Code>;
}

/* ── SCR-ADM-030 Screenings ───────────────────────────────────────────────── */

export function ScreeningsPage() {
  const t = useTranslations("admin.compliance.screenings");
  const ts = useTranslations("admin.compliance.status");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const search = useSearchParams();
  const setParams = useSetParams();
  const filters = readScreeningFilters(search);
  const list = useScreenings(filters);
  const match = useMatchLabel();
  const source = useSourceLabel();
  const n = (v: number) => formatNumber(v, { locale });
  const href = (r: ScreeningResult) => `/admin/compliance/screenings/${encodeURIComponent(r.screening_id)}`;
  const counts = SCREENING_STATUSES.map((s) => [s, list.data?.filter((r) => r.status === s).length ?? 0] as const);

  const columns = useMemo<ColumnDef<ScreeningResult>[]>(
    () => [
      {
        id: "name",
        header: t("col.name"),
        enableSorting: false,
        cell: ({ row }) => (
          <Link href={href(row.original)} className="font-medium text-default hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <bdi>{row.original.screened_name}</bdi>
          </Link>
        ),
      },
      { id: "id", header: t("col.id"), enableSorting: false, cell: ({ row }) => <IdPrefix prefix={row.original.id_number_prefix} /> },
      {
        id: "match",
        header: t("col.match"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-default">
            {match(row.original.match_type)}
            <span className="block text-xs text-muted">{source(row.original.list_source)}</span>
          </span>
        ),
      },
      { id: "score", header: t("col.score"), enableSorting: false, meta: { align: "end" }, cell: ({ row }) => <Score value={row.original.risk_score} /> },
      { id: "status", header: t("col.status"), enableSorting: false, cell: ({ row }) => <ScreeningStatus status={row.original.status} reviewed={!!row.original.reviewed_at} /> },
      {
        id: "when",
        header: t("col.when"),
        enableSorting: false,
        cell: ({ row }) => (
          <time className="text-sm text-muted" dateTime={row.original.screened_at} title={formatDateTime(row.original.screened_at, { locale, timeZone })}>
            {formatRelative(row.original.screened_at, { locale, timeZone })}
          </time>
        ),
      },
    ],
    // href, match and source only read the values listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, locale, timeZone],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")}>
        <DownloadButton label={t("download")} run={() => downloadScreenings(filters)} />
      </Header>

      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label={t("status")}>
          <Select
            value={filters.status || "all"}
            onValueChange={(v) => setParams({ status: v === "all" ? null : v })}
            options={[{ value: "all", label: t("all") }, ...SCREENING_STATUSES.map((s) => ({ value: s, label: ts(s) }))]}
          />
        </Field>
        <Field label={t("from")}>
          <Input type="date" value={filters.from} onChange={(e) => setParams({ from: e.target.value || null })} />
        </Field>
        <OrgPicker value={filters.org} label={t("organization")} helper={t("organizationHelp")} onChange={(id) => setParams({ org: isUuid(id) ? id : null })} />
        <p className="text-xs text-muted sm:col-span-2 lg:col-span-3">{t("downloadNote")}</p>
      </Card>

      <section aria-label={t("figures")}>
        <ul className="grid grid-cols-3 gap-3">
          {counts.map(([s, c]) => (
            <li key={s}>
              <StatTile className="h-full" loading={list.isPending} label={ts(s)} value={list.data ? n(c) : ""} />
            </li>
          ))}
        </ul>
      </section>

      <DataTable
        caption={t("title")}
        data={list.data ?? []}
        columns={columns}
        getRowId={(r) => r.screening_id}
        loading={list.isPending}
        error={list.error}
        onRetry={() => void list.refetch()}
        empty={<EmptyState title={t("empty")} description={t("emptyHelp")} />}
        renderCard={(r) => (
          <div className="space-y-1">
            <div className="flex items-start justify-between gap-2">
              <Link href={href(r)} className="font-medium text-default hover:underline">
                <bdi>{r.screened_name}</bdi>
              </Link>
              <ScreeningStatus status={r.status} reviewed={!!r.reviewed_at} />
            </div>
            <p className="text-sm text-muted">
              {match(r.match_type)} · {source(r.list_source)}
            </p>
            <p className="flex items-center gap-2 text-xs text-muted">
              <Score value={r.risk_score} /> {formatRelative(r.screened_at, { locale, timeZone })}
            </p>
          </div>
        )}
      />
      {list.data && list.data.length >= LIST_LIMIT && <p className="text-xs text-muted">{t("newestOnly", { shown: n(LIST_LIMIT) })}</p>}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-2 sm:grid-cols-3 sm:gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="min-w-0 text-sm text-default sm:col-span-2">{children}</dd>
    </div>
  );
}

export function ScreeningDetailPage({ id }: { id: string }) {
  const t = useTranslations("admin.compliance.screening");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const q = useScreening(id);
  const canOrgs = useCan("admin.orgs.read");
  const match = useMatchLabel();
  const source = useSourceLabel();
  const back = (
    <Link href="/admin/compliance" className="text-sm text-muted hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
      {t("back")}
    </Link>
  );
  if (q.isPending) return <Skeleton className="mx-auto h-80 max-w-3xl" />;
  if (q.isError)
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        {back}
        <ErrorState headingLevel={1} error={q.error} onRetry={() => void q.refetch()} />
      </div>
    );
  const r = q.data;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {back}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold text-default">
          <bdi>{r.screened_name}</bdi>
        </h1>
        <ScreeningStatus status={r.status} reviewed={!!r.reviewed_at} />
      </div>
      <Card className="p-4">
        <dl className="divide-y divide-default">
          <Row label={t("when")}>{formatDateTime(r.screened_at, { locale, timeZone })}</Row>
          <Row label={t("score")}>
            <Score value={r.risk_score} />
          </Row>
          <Row label={t("match")}>{match(r.match_type)}</Row>
          <Row label={t("source")}>{source(r.list_source)}</Row>
          <Row label={t("id")}>
            <IdPrefix prefix={r.id_number_prefix} />
          </Row>
          <Row label={t("organization")}>
            {r.org_id ? (
              canOrgs ? (
                <Link href={`/admin/organizations/${encodeURIComponent(r.org_id)}`} className="hover:underline">
                  <Code>{r.org_id}</Code>
                </Link>
              ) : (
                <Code>{r.org_id}</Code>
              )
            ) : (
              t("noOrganization")
            )}
          </Row>
          <Row label={t("reservation")}>{r.deal_lock_id ? <Code>{r.deal_lock_id}</Code> : t("noReservation")}</Row>
          {r.reviewed_at && (
            <>
              <Row label={t("reviewedAt")}>
                {formatDateTime(r.reviewed_at, { locale, timeZone })}
                {r.reviewed_by_id && (
                  <span className="block text-xs text-muted">
                    {t("reviewedBy")} <Code>{r.reviewed_by_id}</Code>
                  </span>
                )}
              </Row>
              <Row label={t("reviewNote")}>
                <span dir="auto" className="whitespace-pre-wrap">
                  {r.review_note || "—"}
                </span>
              </Row>
            </>
          )}
        </dl>
      </Card>
      {canReview(r) ? <ReviewScreening row={r} /> : <p className="text-sm text-muted">{t("clearNotReviewed")}</p>}
    </div>
  );
}

/** Clear (not a match) or blocked (confirmed match), with a note; the outcome becomes the status (FBG-113). */
function ReviewScreening({ row }: { row: ScreeningResultDetail }) {
  const t = useTranslations("admin.compliance.screening.review");
  const tu = useTranslations("ui");
  const review = useReviewScreening(row.screening_id);
  const [outcome, setOutcome] = useState<ReviewOutcome | "">("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<{ outcome?: string; note?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const next = { outcome: outcome ? undefined : t("outcomeRequired"), note: note.trim() ? undefined : t("noteRequired") };
    setErrors(next);
    if (next.outcome || next.note || !outcome) return;
    setFailure(null);
    setDone(null);
    review.mutate(
      { outcome, note: note.trim() },
      {
        onSuccess: (r) => {
          setOutcome("");
          setNote("");
          setDone(t(`done.${r.status === "blocked" ? "blocked" : "clear"}`));
        },
        onError: (err) => setFailure(toApiError(err).code === NOT_FLAGGED ? t("notFlagged") : (ownMessage(err) ?? tu(`error.message.${toApiError(err).kind}`))),
      },
    );
  }

  return (
    <Card className="p-4">
      <form onSubmit={submit} noValidate className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold text-default">{row.reviewed_at ? t("titleAgain") : t("title")}</h2>
          <p className="mt-1 text-sm text-muted">{t("help")}</p>
        </div>
        {done && (
          <p role="status" className="text-sm text-success-fg">
            {done}
          </p>
        )}
        <Field group label={t("outcome")} required error={errors.outcome}>
          <RadioGroup
            name="screening-outcome"
            value={outcome}
            onValueChange={(v) => (setOutcome(v as ReviewOutcome), setErrors((x) => ({ ...x, outcome: undefined })))}
            options={REVIEW_OUTCOMES.map((o) => ({ value: o, label: t(`outcomes.${o}.label`), description: t(`outcomes.${o}.help`) }))}
          />
        </Field>
        <Field label={t("note")} required helper={t("noteHelp")} error={errors.note}>
          <Textarea dir="auto" rows={3} maxLength={MAX_NOTE} value={note} onChange={(e) => (setNote(e.target.value), setErrors((x) => ({ ...x, note: undefined })))} />
        </Field>
        {failure && <Alert tone="danger" title={failure} />}
        <Button type="submit" loading={review.isPending}>
          {t("submit")}
        </Button>
      </form>
    </Card>
  );
}

/* ── SCR-ADM-031 Sanctions ────────────────────────────────────────────────── */

export function SanctionsPage() {
  const t = useTranslations("admin.compliance.sanctions");
  const tr = useTranslations("admin.compliance.risk");
  const ti = useTranslations("admin.compliance.idType");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const list = useSanctions();
  const remove = useRemoveSanction();
  const source = useSourceLabel();
  const [removing, setRemoving] = useState<SanctionRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const risk = (r: string) => <StatusBadge tone={RISK_TONE[r] ?? "neutral"} label={tr.has(r) ? tr(r as "high") : r} />;
  const idText = (r: SanctionRecord) =>
    r.id_number_prefix ? (
      <span className="text-sm">
        <IdPrefix prefix={r.id_number_prefix} />
        {r.id_type && <span className="ms-1 text-xs text-muted">{ti.has(r.id_type) ? ti(r.id_type as "cnic") : r.id_type}</span>}
      </span>
    ) : (
      <span className="text-subtle">—</span>
    );
  const removeButton = (r: SanctionRecord) => (
    <Button size="sm" variant="secondary" onClick={() => setRemoving(r)} aria-label={t("removeNamed", { name: r.name })}>
      {t("remove")}
    </Button>
  );

  const columns = useMemo<ColumnDef<SanctionRecord>[]>(
    () => [
      { id: "name", header: t("col.name"), enableSorting: false, cell: ({ row }) => <bdi className="font-medium text-default">{row.original.name}</bdi> },
      { id: "id", header: t("col.id"), enableSorting: false, cell: ({ row }) => idText(row.original) },
      { id: "source", header: t("col.source"), enableSorting: false, cell: ({ row }) => <span className="text-sm">{source(row.original.list_source)}</span> },
      { id: "risk", header: t("col.risk"), enableSorting: false, cell: ({ row }) => risk(row.original.risk_level) },
      { id: "added", header: t("col.added"), enableSorting: false, cell: ({ row }) => <span className="text-sm text-muted">{formatRelative(row.original.created_at, { locale, timeZone })}</span> },
      { id: "actions", header: () => <span className="sr-only">{t("col.actions")}</span>, enableSorting: false, cell: ({ row }) => removeButton(row.original) },
    ],
    // The helpers only read the values listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, locale, timeZone],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")} />
      <AddSanction onDone={setNotice} />
      {notice && <Notice>{notice}</Notice>}
      <section aria-labelledby="sanction-list" className="space-y-3">
        <h2 id="sanction-list" className="text-lg font-semibold text-default">
          {t("listTitle")}
        </h2>
        {list.data && (
          <p className="text-sm text-muted" aria-live="polite">
            {t("count", { count: list.data.length, shown: formatNumber(list.data.length, { locale }) })}
          </p>
        )}
        <DataTable
          caption={t("listTitle")}
          data={list.data ?? []}
          columns={columns}
          getRowId={(r) => r.id}
          loading={list.isPending}
          error={list.error}
          onRetry={() => void list.refetch()}
          empty={<EmptyState title={t("empty")} description={t("emptyHelp")} />}
          renderCard={(r) => (
            <div className="space-y-1">
              <div className="flex items-start justify-between gap-2">
                <bdi className="font-medium text-default">{r.name}</bdi>
                {removeButton(r)}
              </div>
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                {source(r.list_source)} {risk(r.risk_level)} {idText(r)}
              </p>
            </div>
          )}
        />
        <p className="text-xs text-subtle">{t("audited")}</p>
      </section>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={t("removeTitle", { name: removing?.name ?? "" })}
        description={t("removeBody")}
        confirmLabel={t("remove")}
        destructive
        onConfirm={async () => {
          if (!removing) return;
          try {
            await remove.mutateAsync(removing.id);
          } catch (e) {
            if (toApiError(e).status !== 404) throw e; // removed elsewhere: the list is fresh again
          }
          setNotice(t("removed", { name: removing.name }));
        }}
      />
    </div>
  );
}

function AddSanction({ onDone }: { onDone: (message: string) => void }) {
  const t = useTranslations("admin.compliance.sanctions.add");
  const tr = useTranslations("admin.compliance.risk");
  const ti = useTranslations("admin.compliance.idType");
  const tu = useTranslations("ui");
  const source = useSourceLabel();
  const add = useAddSanction();
  const [v, setV] = useState({ name: "", idNumber: "", idType: "none", listSource: "LOCAL", riskLevel: "high" });
  const [missing, setMissing] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const name = v.name.trim();
    if (!name) return setMissing(true);
    setFailure(null);
    add.mutate(
      { name, idNumber: v.idNumber.trim(), idType: v.idType === "none" ? "" : v.idType, listSource: v.listSource, riskLevel: v.riskLevel },
      {
        onSuccess: () => {
          setV({ name: "", idNumber: "", idType: "none", listSource: "LOCAL", riskLevel: "high" });
          onDone(t("added", { name }));
        },
        onError: (err) => setFailure(ownMessage(err) ?? tu(`error.message.${toApiError(err).kind}`)),
      },
    );
  }

  return (
    <Card className="p-4">
      <form onSubmit={submit} noValidate className="space-y-3">
        <h2 className="text-lg font-semibold text-default">{t("title")}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label={t("name")} required error={missing ? t("nameRequired") : undefined}>
            <Input dir="auto" autoComplete="off" maxLength={MAX_NAME} value={v.name} onChange={(e) => (setV({ ...v, name: e.target.value }), setMissing(false))} />
          </Field>
          <Field label={t("idNumber")} helper={t("idNumberHelp")}>
            <Input dir="ltr" autoComplete="off" maxLength={40} value={v.idNumber} onChange={(e) => setV({ ...v, idNumber: e.target.value })} />
          </Field>
          <Field label={t("idType")}>
            <Select value={v.idType} onValueChange={(x) => setV({ ...v, idType: x })} options={[{ value: "none", label: t("noIdType") }, ...ID_TYPES.map((x) => ({ value: x, label: ti(x) }))]} />
          </Field>
          <Field label={t("source")}>
            <Select value={v.listSource} onValueChange={(x) => setV({ ...v, listSource: x })} options={LIST_SOURCES.map((x) => ({ value: x, label: source(x) }))} />
          </Field>
          <Field label={t("risk")}>
            <Select value={v.riskLevel} onValueChange={(x) => setV({ ...v, riskLevel: x })} options={RISK_LEVELS.map((x) => ({ value: x, label: tr(x) }))} />
          </Field>
        </div>
        {failure && <Alert tone="danger" title={failure} />}
        <Button type="submit" loading={add.isPending}>
          {t("submit")}
        </Button>
      </form>
    </Card>
  );
}

/* ── SCR-ADM-032 Privacy operations ───────────────────────────────────────── */

export function PrivacyPage() {
  const t = useTranslations("admin.compliance.privacy");
  const search = useSearchParams();
  const setParams = useSetParams();
  const raw = search.get("request") ?? "";
  const request = isUuid(raw) ? raw.toLowerCase() : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")} />
      <div className="grid gap-6 lg:grid-cols-3">
        <PiiSummary />
        <Erasure request={request} onRequest={(id) => setParams({ request: id })} />
      </div>
      <ErasureRequests onRequest={(id) => setParams({ request: id })} />
      <AuditLog onRequest={(id) => setParams({ request: id })} />
    </div>
  );
}

function PiiSummary() {
  const t = useTranslations("admin.compliance.privacy.pii");
  const tp = useTranslations("admin.compliance.privacy.pattern");
  const locale = useLocale() as AppLocale;
  const q = usePiiSummary();
  return (
    <Card className="p-4">
      <h2 id="pii-title" className="text-base font-semibold text-default">
        {t("title")}
      </h2>
      <p className="mt-1 text-sm text-muted">{t("help")}</p>
      {q.isPending ? (
        <Skeleton className="mt-3 h-24 w-full" />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{t("none")}</p>
      ) : (
        <ul aria-labelledby="pii-title" className="mt-3 divide-y divide-default">
          {q.data.map(([pattern, count]) => (
            <li key={pattern} className="flex items-center justify-between gap-3 py-1.5 text-sm">
              <span className="text-default">{tp.has(pattern) ? tp(pattern as "phone") : <Code>{pattern}</Code>}</span>
              <span className="tabular-nums text-muted">{formatNumber(count, { locale })}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Erasure({ request, onRequest }: { request: string | null; onRequest: (id: string | null) => void }) {
  const t = useTranslations("admin.compliance.privacy.erasure");
  const [phone, setPhone] = useState("");
  const [lookup, setLookup] = useState("");
  const [errors, setErrors] = useState<{ phone?: string; lookup?: string }>({});
  const [confirming, setConfirming] = useState<string | null>(null);

  function start(e: FormEvent) {
    e.preventDefault();
    const p = toE164(phone);
    if (!E164.test(p)) return setErrors({ phone: t("phoneInvalid") });
    setErrors({});
    setConfirming(p);
  }
  function find(e: FormEvent) {
    e.preventDefault();
    if (!isUuid(lookup)) return setErrors({ lookup: t("idInvalid") });
    setErrors({});
    onRequest(lookup.trim().toLowerCase());
  }

  return (
    <Card className="space-y-4 p-4 lg:col-span-2">
      <div>
        <h2 className="text-base font-semibold text-default">{t("title")}</h2>
        <p className="mt-1 text-sm text-muted">{t("help")}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <form onSubmit={start} noValidate className="space-y-2">
          <Field label={t("phone")} helper={t("phoneHelp")} error={errors.phone}>
            <Input dir="ltr" type="tel" autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <Button type="submit" variant="danger">
            {t("start")}
          </Button>
        </form>
        <form onSubmit={find} noValidate className="space-y-2">
          <Field label={t("lookup")} helper={t("lookupHelp")} error={errors.lookup}>
            <Input dir="ltr" autoComplete="off" maxLength={36} value={lookup} onChange={(e) => setLookup(e.target.value)} />
          </Field>
          <Button type="submit" variant="secondary">
            {t("find")}
          </Button>
        </form>
      </div>
      {request && <ErasureStatus id={request} onClose={() => onRequest(null)} />}
      {confirming && (
        <ConfirmErasure
          phone={confirming}
          onClose={() => setConfirming(null)}
          onStarted={(id) => {
            setPhone("");
            setConfirming(null);
            onRequest(id);
          }}
        />
      )}
    </Card>
  );
}

/** Irreversible: the phone number is typed again before anything is sent. */
function ConfirmErasure({ phone, onClose, onStarted }: { phone: string; onClose: () => void; onStarted: (id: string) => void }) {
  const t = useTranslations("admin.compliance.privacy.erasure");
  const tu = useTranslations("ui");
  const startErasure = useStartErasure();
  const [again, setAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const matches = toE164(again) === phone;

  async function confirm() {
    if (!matches) return setError(t("mismatch"));
    setError(null);
    try {
      onStarted((await startErasure.mutateAsync(phone)).request_id);
    } catch (e) {
      const why = erasureRefusal(toApiError(e).code);
      setError(why ? t(`refused.${why}`) : (ownMessage(e) ?? tu(`error.message.${toApiError(e).kind}`)));
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !startErasure.isPending && onClose()}>
      <DialogContent
        size="sm"
        title={t("confirmTitle", { phone: formatPhone(phone) })}
        description={t("confirmBody")}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={startErasure.isPending}>
              {tu("cancel")}
            </Button>
            <Button variant="danger" onClick={confirm} loading={startErasure.isPending}>
              {t("confirm")}
            </Button>
          </>
        }
      >
        <Field label={t("typeAgain")} error={error ?? undefined}>
          <Input dir="ltr" type="tel" autoComplete="off" value={again} onChange={(e) => (setAgain(e.target.value), setError(null))} />
        </Field>
      </DialogContent>
    </Dialog>
  );
}

const ERASURE_TONE: Record<string, Tone> = { pending: "info", processing: "info", completed: "success", failed: "danger" };

function ErasureStatus({ id, onClose }: { id: string; onClose: () => void }) {
  const t = useTranslations("admin.compliance.privacy.erasure");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const q = useErasure(id);
  return (
    <section aria-labelledby="erasure-status" className="rounded-card border border-default p-4" aria-live="polite">
      <div className="flex items-start justify-between gap-3">
        <h3 id="erasure-status" className="text-sm font-semibold text-default">
          {t("statusTitle")} <Code>{id}</Code>
        </h3>
        <button type="button" onClick={onClose} className="text-sm text-muted underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
          {t("close")}
        </button>
      </div>
      {q.isPending ? (
        <Skeleton className="mt-2 h-12 w-full" />
      ) : q.isError ? (
        <ErrorState error={q.error} />
      ) : (
        <dl className="mt-2 divide-y divide-default">
          <Row label={t("status")}>
            <StatusBadge tone={ERASURE_TONE[q.data.status] ?? "neutral"} label={t.has(`state.${q.data.status}`) ? t(`state.${q.data.status}` as "state.pending") : q.data.status} />
          </Row>
          <Row label={t("requested")}>{formatDateTime(q.data.requested_at, { locale, timeZone })}</Row>
          <Row label={t("completed")}>{q.data.completed_at ? formatDateTime(q.data.completed_at, { locale, timeZone }) : "—"}</Row>
          <Row label={t("regulation")}>{q.data.regulation ? <Code>{q.data.regulation}</Code> : "—"}</Row>
          {erasureSteps(q.data.erasure_scope).length > 0 && (
            <Row label={t("steps")}>
              <ul className="space-y-0.5">
                {erasureSteps(q.data.erasure_scope).map(([step, count]) => (
                  <li key={step}>
                    <Code>{step}</Code> · {formatNumber(count, { locale })}
                  </li>
                ))}
              </ul>
            </Row>
          )}
        </dl>
      )}
    </section>
  );
}

/** Erasure requests, newest first, with nothing about the person (FBG-116); opening one shows its status above. */
function ErasureRequests({ onRequest }: { onRequest: (id: string) => void }) {
  const t = useTranslations("admin.compliance.privacy.requests");
  const te = useTranslations("admin.compliance.privacy.erasure");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const search = useSearchParams();
  const setParams = useSetParams();
  const filters = readErasureFilters(search);
  const list = useErasureRequests(filters);
  const state = (s: string) => (te.has(`state.${s}`) ? te(`state.${s}` as "state.pending") : s);
  const when = (iso: string | null) =>
    iso ? (
      <time className="text-sm text-muted" dateTime={iso} title={formatDateTime(iso, { locale, timeZone })}>
        {formatRelative(iso, { locale, timeZone })}
      </time>
    ) : (
      <span className="text-sm text-subtle">—</span>
    );
  const open = (r: RtbfRow) => (
    <button type="button" onClick={() => onRequest(r.id)} className="text-sm text-default underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus" aria-label={t("openNamed", { id: r.id.slice(0, 8) })}>
      {t("open")}
    </button>
  );
  const pages = list.data ? Math.max(1, Math.ceil(list.data.count / ERASURE_PAGE)) : 1;

  const columns = useMemo<ColumnDef<RtbfRow>[]>(
    () => [
      { id: "status", header: t("col.status"), enableSorting: false, cell: ({ row }) => <StatusBadge tone={ERASURE_TONE[row.original.status] ?? "neutral"} label={state(row.original.status)} /> },
      { id: "requested", header: t("col.requested"), enableSorting: false, cell: ({ row }) => when(row.original.requested_at) },
      { id: "finished", header: t("col.finished"), enableSorting: false, cell: ({ row }) => when(row.original.completed_at) },
      { id: "regulation", header: t("col.regulation"), enableSorting: false, cell: ({ row }) => (row.original.regulation ? <Code>{row.original.regulation}</Code> : <span className="text-subtle">—</span>) },
      { id: "id", header: t("col.id"), enableSorting: false, cell: ({ row }) => <Code>{row.original.id.slice(0, 8)}…</Code> },
      { id: "open", header: () => <span className="sr-only">{t("col.open")}</span>, enableSorting: false, cell: ({ row }) => open(row.original) },
    ],
    // state, when and open only read the values listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, te, locale, timeZone],
  );

  return (
    <section aria-labelledby="erasure-requests" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="erasure-requests" className="text-lg font-semibold text-default">
            {t("title")}
          </h2>
          <p className="mt-1 text-sm text-muted">{t("help")}</p>
        </div>
        <Field label={t("status")} className="w-56">
          <Select
            value={filters.status || "all"}
            onValueChange={(v) => setParams({ estatus: v === "all" ? null : v, epage: null })}
            options={[{ value: "all", label: t("all") }, ...ERASURE_STATES.map((s) => ({ value: s, label: state(s) }))]}
          />
        </Field>
      </div>
      {list.data && <p className="text-sm text-muted">{t("count", { count: list.data.count, shown: formatNumber(list.data.count, { locale }) })}</p>}
      <DataTable
        caption={t("title")}
        data={list.data?.results ?? []}
        columns={columns}
        getRowId={(r) => r.id}
        loading={list.isPending}
        error={list.error}
        onRetry={() => void list.refetch()}
        empty={<EmptyState title={filters.status ? t("emptyFiltered") : t("empty")} />}
        renderCard={(r) => (
          <div className="space-y-1">
            <div className="flex items-start justify-between gap-2">
              <StatusBadge tone={ERASURE_TONE[r.status] ?? "neutral"} label={state(r.status)} />
              {open(r)}
            </div>
            <p className="text-xs text-muted">
              {t("col.requested")}: {formatRelative(r.requested_at, { locale, timeZone })}
              {r.regulation && (
                <>
                  {" "}
                  · <Code>{r.regulation}</Code>
                </>
              )}
            </p>
          </div>
        )}
      />
      <Pager page={filters.page} pages={pages} onPage={(p) => setParams({ epage: p > 1 ? String(p) : null })} />
    </section>
  );
}

function AuditLog({ onRequest }: { onRequest: (id: string) => void }) {
  const t = useTranslations("admin.compliance.privacy.audit");
  const ta = useTranslations("admin.compliance.privacy.action");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const search = useSearchParams();
  const setParams = useSetParams();
  const filters = readAuditFilters(search);
  const list = usePrivacyAudit(filters);
  const [jurisdiction, setJurisdiction] = useState(filters.jurisdiction);
  const action = (a: string) => (ta.has(a) ? ta(a as "pii_detected") : a);
  const request = (r: PrivacyAuditEntry) => {
    const id = requestIdOf(r);
    return id ? (
      <button type="button" onClick={() => onRequest(id)} className="text-sm text-default underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
        {t("showRequest")}
      </button>
    ) : null;
  };

  const columns = useMemo<ColumnDef<PrivacyAuditEntry>[]>(
    () => [
      {
        id: "action",
        header: t("col.action"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="flex flex-wrap items-center gap-1 text-sm text-default">
            {action(row.original.action)}
            {row.original.is_sensitive && <StatusBadge tone="warning" label={t("sensitive")} />}
          </span>
        ),
      },
      {
        id: "subject",
        header: t("col.subject"),
        enableSorting: false,
        cell: ({ row }) => (row.original.subject_identifier ? <Code>{row.original.subject_identifier.slice(0, 12)}…</Code> : <span className="text-subtle">—</span>),
      },
      {
        id: "rule",
        header: t("col.rule"),
        enableSorting: false,
        cell: ({ row }) => <Code>{[row.original.jurisdiction, row.original.regulation].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(" · ") || "—"}</Code>,
      },
      { id: "request", header: t("col.request"), enableSorting: false, cell: ({ row }) => request(row.original) },
      {
        id: "when",
        header: t("col.when"),
        enableSorting: false,
        cell: ({ row }) => (
          <time className="text-sm text-muted" dateTime={row.original.created_at} title={formatDateTime(row.original.created_at, { locale, timeZone })}>
            {formatRelative(row.original.created_at, { locale, timeZone })}
          </time>
        ),
      },
    ],
    // action and request only read the values listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, locale, timeZone],
  );

  return (
    <section aria-labelledby="privacy-audit" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="privacy-audit" className="text-lg font-semibold text-default">
            {t("title")}
          </h2>
          <p className="mt-1 text-sm text-muted">{t("help")}</p>
        </div>
        <DownloadButton label={t("download")} run={() => downloadPrivacyAudit(filters)} />
      </div>
      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label={t("action")}>
          <Select
            value={filters.action || "all"}
            onValueChange={(v) => setParams({ action: v === "all" ? null : v })}
            options={[{ value: "all", label: t("all") }, ...AUDIT_ACTIONS.map((a) => ({ value: a, label: action(a) }))]}
          />
        </Field>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setParams({ jurisdiction: jurisdiction.trim() || null });
          }}
        >
          <Field label={t("jurisdiction")} helper={t("jurisdictionHelp")}>
            <Input dir="ltr" maxLength={20} value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} onBlur={() => setParams({ jurisdiction: jurisdiction.trim() || null })} />
          </Field>
        </form>
        <OrgPicker value={filters.org} label={t("organization")} onChange={(id) => setParams({ org: isUuid(id) ? id : null })} />
        <p className="text-xs text-muted sm:col-span-2 lg:col-span-3">{t("downloadNote")}</p>
      </Card>
      <DataTable
        caption={t("title")}
        data={list.data ?? []}
        columns={columns}
        getRowId={(r) => r.id}
        loading={list.isPending}
        error={list.error}
        onRetry={() => void list.refetch()}
        empty={<EmptyState title={t("empty")} />}
        renderCard={(r) => (
          <div className="space-y-1">
            <div className="flex items-start justify-between gap-2">
              <span className="font-medium text-default">{action(r.action)}</span>
              {r.is_sensitive && <StatusBadge tone="warning" label={t("sensitive")} />}
            </div>
            <p className="text-xs text-muted">
              {formatRelative(r.created_at, { locale, timeZone })} {r.jurisdiction && <Code>{r.jurisdiction}</Code>}
            </p>
            {request(r)}
          </div>
        )}
      />
      {list.data && list.data.length >= LIST_LIMIT && <p className="text-xs text-muted">{t("newestOnly", { shown: formatNumber(LIST_LIMIT, { locale }) })}</p>}
    </section>
  );
}
