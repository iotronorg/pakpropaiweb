"use client";

/**
 * SCR-ADM-012 Verification queue and SCR-ADM-013 review (FE-ADMIN-004, `admin.verification`).
 *
 * Queue: requests by outcome (waiting by default), newest first, 25 a page (paged by the backend). Waiting requests can be failed together with one note. Review: the listing, the
 * scanned documents with what was read from them and their warnings, and the decision: passed (the
 * listing becomes verified and gets a certificate), failed or disputed (a note is required: the lister
 * is told). National ID numbers read from documents are masked.
 */
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { formatDateTime, formatNumber, formatPhone, formatRelative, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { CertificateCard, LinkDocumentButton, ReviewBadge, documentHref } from "./DocumentsPages";
import { FraudCheck } from "./FraudPages";
import { Pager } from "./Pager";
import { ReasonDialog } from "./UserDialogs";
import {
  VERIFICATION_STATUSES,
  maskId,
  readVerificationFilters,
  useBulkReject,
  useDecideVerification,
  useVerification,
  useVerificationDocuments,
  useVerificationQueue,
  verificationFilterQuery,
  type Decision,
  type DocumentScan,
  type Verification,
  type VerificationFilters,
} from "./listings-api";

const TONE: Record<string, Tone> = { pending: "warning", passed: "success", failed: "neutral", disputed: "danger" };

export function VerificationBadge({ status }: { status?: string | null }) {
  const t = useTranslations("admin.verification.status");
  const s = status ?? "pending";
  return <StatusBadge tone={TONE[s] ?? "neutral"} label={t.has(s) ? t(s as "pending") : s} />;
}

/** Document type in words; unknown types are shown as sent. */
function useDocType() {
  const t = useTranslations("admin.verification.docType");
  return (type?: string | null) => (type && t.has(type) ? t(type as "other") : (type ?? "").replace(/_/g, " ") || "—");
}

/** Backend warnings are free-form (strings or {message|flag|reason}): show them as text, never as markup. */
export function flagText(flags: unknown): string[] {
  if (!flags) return [];
  const list = Array.isArray(flags) ? flags : typeof flags === "object" ? Object.entries(flags as Record<string, unknown>).map(([k, v]) => (v === true ? k : `${k}: ${String(v)}`)) : [flags];
  return list
    .map((f) => {
      if (f == null) return "";
      if (typeof f === "string" || typeof f === "number") return String(f);
      const o = f as Record<string, unknown>;
      const text = o.message ?? o.detail ?? o.reason ?? o.flag ?? o.type ?? o.code;
      return text == null ? "" : String(text);
    })
    .map((s) => s.replace(/_/g, " ").trim())
    .filter(Boolean);
}

/** What the fraud check starts with: the requester's phone and the owner names read from the documents (editable). */
export function fraudQuery(v: Pick<Verification, "requester_phone">, docs: Pick<DocumentScan, "owner_name">[]): string {
  const names = [...new Set(docs.map((d) => d.owner_name?.trim()).filter((n): n is string => Boolean(n)))];
  return [v.requester_phone ?? "", ...names].filter(Boolean).join(" ").slice(0, 500);
}

const reviewHref = (v: Pick<Verification, "id">) => `/admin/verification/${encodeURIComponent(v.id)}`;

/* ── SCR-ADM-012 Queue ────────────────────────────────────────────────────── */

export function VerificationQueuePage() {
  const t = useTranslations("admin.verification");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const docType = useDocType();
  const filters = readVerificationFilters(search);
  const queue = useVerificationQueue(filters);
  const [rejecting, setRejecting] = useState<{ rows: Verification[]; clear: () => void } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const reject = useBulkReject();

  function update(next: Partial<VerificationFilters>) {
    router.replace(`${pathname}${verificationFilterQuery({ ...filters, page: 1, ...next })}`);
  }

  const columns = useMemo<ColumnDef<Verification>[]>(
    () => [
      {
        id: "listing",
        header: t("col.listing"),
        enableSorting: false,
        cell: ({ row }) => (
          <Link href={reviewHref(row.original)} className="block min-w-0 font-medium text-default hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <bdi className="block truncate">{row.original.property_title || t("untitled")}</bdi>
            {row.original.property_city && <bdi className="block text-xs font-normal text-subtle">{row.original.property_city}</bdi>}
          </Link>
        ),
      },
      { id: "status", header: t("col.status"), enableSorting: false, cell: ({ row }) => <VerificationBadge status={row.original.status} /> },
      {
        id: "documents",
        header: t("col.documents"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-muted">
            {row.original.document_count === 0 ? t("noDocuments") : row.original.document_types.map(docType).join(", ")}
          </span>
        ),
      },
      {
        id: "flags",
        header: t("col.flags"),
        enableSorting: false,
        cell: ({ row }) =>
          row.original.total_red_flags > 0 ? (
            <StatusBadge tone="danger" label={t("flags", { count: row.original.total_red_flags })} />
          ) : (
            <span className="text-sm text-subtle">—</span>
          ),
      },
      {
        id: "requested",
        header: t("col.requested"),
        enableSorting: false,
        cell: ({ row }) => <span className="text-sm text-muted">{formatRelative(row.original.created_at, { locale, timeZone })}</span>,
      },
    ],
    [t, docType, locale, timeZone],
  );

  const page = queue.data ?? null;
  const pendingOnly = filters.status === "pending";

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </div>

      <div className="grid gap-3 sm:max-w-xs">
        <Field label={t("filter.status")}>
          <Select
            value={filters.status}
            onValueChange={(v) => update({ status: v as VerificationFilters["status"] })}
            options={[...VERIFICATION_STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) })), { value: "all", label: t("filter.all") }]}
          />
        </Field>
      </div>

      {notice && (
        <p role="status" className="rounded-card border border-default bg-surface px-4 py-3 text-sm text-default">
          {notice}
        </p>
      )}
      {page && (
        <p className="text-sm text-muted" aria-live="polite">
          {t("count", { count: page.total, shown: formatNumber(page.total, { locale }) })}
        </p>
      )}

      <DataTable
        caption={t("caption")}
        data={page?.rows ?? []}
        columns={columns}
        getRowId={(v) => v.id}
        loading={queue.isPending}
        error={queue.error}
        onRetry={() => void queue.refetch()}
        empty={<EmptyState title={pendingOnly ? t("emptyPending") : t("empty")} />}
        selectable={pendingOnly}
        rowLabel={(v) => v.property_title || v.id}
        bulkActions={(rows, clear) => (
          <Button size="sm" variant="secondary" onClick={() => setRejecting({ rows, clear })}>
            {t("bulkReject.label")}
          </Button>
        )}
        renderCard={(v) => (
          <Link href={reviewHref(v)} className="block space-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <bdi className="block font-medium text-default">{v.property_title || t("untitled")}</bdi>
            <span className="block text-xs text-subtle">
              {v.document_count === 0 ? t("noDocuments") : v.document_types.map(docType).join(", ")} · {formatRelative(v.created_at, { locale, timeZone })}
            </span>
            <span className="flex flex-wrap gap-1">
              <VerificationBadge status={v.status} />
              {v.total_red_flags > 0 && <StatusBadge tone="danger" label={t("flags", { count: v.total_red_flags })} />}
            </span>
          </Link>
        )}
      />

      {page && <Pager page={page.page} pages={page.pages} onPage={(p) => update({ page: p })} />}

      <ReasonDialog
        open={rejecting !== null}
        onOpenChange={(o) => !o && setRejecting(null)}
        title={t("bulkReject.title", { count: rejecting?.rows.length ?? 0 })}
        description={t("bulkReject.body")}
        reasonHelp={t("noteHelp")}
        submitLabel={t("bulkReject.label")}
        destructive
        onConfirm={async (notes) => {
          if (!rejecting) return;
          const r = await reject.mutateAsync({ ids: rejecting.rows.map((v) => v.id), notes });
          rejecting.clear();
          setNotice(t("bulkReject.done", { count: r.rejected }));
        }}
      />
    </div>
  );
}

/* ── SCR-ADM-013 Review ───────────────────────────────────────────────────── */

export function VerificationReviewPage({ id }: { id: string }) {
  const t = useTranslations("admin.verification");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const item = useVerification(id);
  const docs = useVerificationDocuments(id);
  const canListings = useCan("admin.listings.lifecycle");
  const canFraud = useCan("admin.fraud");
  const [notice, setNotice] = useState<string | null>(null);

  const back = (
    <Link href="/admin/verification" className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default">
      <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
      {t("back")}
    </Link>
  );

  if (item.isPending) {
    return (
      <div className="mx-auto max-w-5xl space-y-4" aria-busy="true">
        {back}
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (item.isError || !item.data) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        {back}
        {item.isError ? <ErrorState error={item.error} onRetry={() => void item.refetch()} /> : <Alert tone="warning" title={t("notFound")} />}
      </div>
    );
  }

  const v = item.data;
  const warnings = flagText(v.fraud_flags);
  const facts: Array<[string, React.ReactNode]> = [
    [t("review.requested"), formatDateTime(v.created_at, { locale, timeZone })],
    [t("review.requester"), v.requester_phone ? <span dir="ltr">{formatPhone(v.requester_phone)}</span> : "—"],
  ];
  if (v.status !== "pending") {
    facts.push([t("review.reviewer"), v.reviewer_phone ? <span dir="ltr">{formatPhone(v.reviewer_phone)}</span> : "—"]);
    if (v.verified_at) facts.push([t("review.decided"), formatDateTime(v.verified_at, { locale, timeZone })]);
  }
  if (v.signal_score != null) facts.push([t("review.signal"), formatNumber(v.signal_score, { locale })]);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {back}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-default">
              <bdi>{v.property_title || t("untitled")}</bdi>
            </h1>
            <VerificationBadge status={v.status} />
          </div>
          <p className="mt-1 text-sm text-muted">
            {v.property_city && <bdi>{v.property_city}</bdi>}
            {v.property_city && canListings && " · "}
            {canListings && (
              <Link className="underline" href={`/admin/properties/${encodeURIComponent(v.property_id)}`}>
                {t("review.openListing")}
              </Link>
            )}
          </p>
        </div>
        <Decisions v={v} onDone={setNotice} />
      </header>

      {notice && (
        <p role="status" className="rounded-card border border-default bg-surface px-4 py-3 text-sm text-default">
          {notice}
        </p>
      )}

      {warnings.length > 0 && (
        <Alert tone="danger" title={t("review.warnings")}>
          <ul className="mt-1 list-disc ps-5">
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </Alert>
      )}

      <Card className="p-4">
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 sm:block">
              <dt className="text-muted">{label}</dt>
              <dd className="text-default">{value}</dd>
            </div>
          ))}
        </dl>
        {v.notes?.trim() && (
          <div className="mt-3 border-t border-default pt-3 text-sm">
            <p className="text-muted">{t("review.notes")}</p>
            <p dir="auto" className="whitespace-pre-line text-default">
              {v.notes}
            </p>
          </div>
        )}
      </Card>

      {v.status === "passed" && <CertificateCard propertyId={v.property_id} />}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-default">{t("review.documents", { count: v.document_count })}</h2>
          <LinkDocumentButton verificationId={v.id} onDone={setNotice} />
        </div>
        {docs.isPending ? (
          <Skeleton className="h-32 w-full" />
        ) : docs.isError ? (
          <ErrorState error={docs.error} onRetry={() => void docs.refetch()} />
        ) : docs.data.length === 0 ? (
          <Card>
            <EmptyState title={t("noDocuments")} description={t("review.noDocumentsHelp")} />
          </Card>
        ) : (
          docs.data.map((d) => <DocumentCard key={d.id} d={d} />)
        )}
      </section>

      {canFraud && !docs.isPending && (
        <section className="space-y-3" aria-labelledby="fraud-check-heading">
          <h2 id="fraud-check-heading" className="text-lg font-semibold text-default">
            {t("review.fraudCheck")}
          </h2>
          <FraudCheck key={v.id} initial={fraudQuery(v, docs.data ?? [])} />
        </section>
      )}
    </div>
  );
}

function Decisions({ v, onDone }: { v: Verification; onDone: (message: string) => void }) {
  const t = useTranslations("admin.verification.decide");
  const decide = useDecideVerification(v.id);
  const [open, setOpen] = useState<Decision | null>(null);
  // Waiting requests, and disputed ones once the problem is settled.
  if (v.status !== "pending" && v.status !== "disputed") return null;
  const run = (status: Decision) => (notes: string) => decide.mutateAsync({ status, notes }).then(() => onDone(t(`${status}.done`)));
  return (
    <>
      <span className="flex flex-wrap gap-2">
        <Button onClick={() => setOpen("passed")}>{t("passed.label")}</Button>
        <Button variant="secondary" onClick={() => setOpen("failed")}>
          {t("failed.label")}
        </Button>
        {v.status === "pending" && (
          <Button variant="secondary" onClick={() => setOpen("disputed")}>
            {t("disputed.label")}
          </Button>
        )}
      </span>
      <ConfirmDialog
        open={open === "passed"}
        onOpenChange={(o) => !o && setOpen(null)}
        title={t("passed.title")}
        description={v.document_count === 0 ? t("passed.bodyNoDocuments") : t("passed.body")}
        confirmLabel={t("passed.label")}
        onConfirm={() => run("passed")(v.notes ?? "")}
      />
      {(["failed", "disputed"] as const).map((s) => (
        <ReasonDialog
          key={s}
          open={open === s}
          onOpenChange={(o) => !o && setOpen(null)}
          title={t(`${s}.title`)}
          description={t(`${s}.body`)}
          reasonHelp={t("noteHelp")}
          submitLabel={t(`${s}.label`)}
          destructive
          onConfirm={run(s)}
        />
      ))}
    </>
  );
}

function DocumentCard({ d }: { d: DocumentScan }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("admin.verification.document");
  const locale = useLocale() as AppLocale;
  const docType = useDocType();
  const flags = flagText(d.red_flags);
  const read: Array<[string, React.ReactNode]> = [];
  const add = (label: string, value?: string | null, ltr = false) => {
    if (value && value.trim()) read.push([label, ltr ? <span dir="ltr">{value}</span> : <bdi>{value}</bdi>]);
  };
  add(t("ownerName"), d.owner_name);
  add(t("idNumber"), maskId(d.cnic_number), true);
  add(t("address"), d.property_address);
  add(t("area"), d.area);
  add(t("authority"), d.authority);
  const level = (d.confidence ?? "").toLowerCase();
  add(t("confidence"), t.has(`level.${level}`) ? t(`level.${level}` as "level.high") : d.confidence);
  const tone: Tone = d.status === "suspicious" ? "danger" : d.status === "unreadable" ? "warning" : "success";
  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-medium text-default">
          <Link href={documentHref(d.id)} className="hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            {docType(d.document_type)}
          </Link>
        </h3>
        <span className="flex flex-wrap items-center gap-2">
          <ReviewBadge status={d.review_status} />
          {d.status && <StatusBadge tone={tone} label={t.has(`status.${d.status}`) ? t(`status.${d.status}` as "status.clean") : d.status} />}
          <time dateTime={d.created_at} className="text-xs text-muted">
            {formatDateTime(d.created_at, { locale, timeZone })}
          </time>
        </span>
      </div>
      {read.length > 0 ? (
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {read.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 sm:block">
              <dt className="text-muted">{label}</dt>
              <dd className="text-default">{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm text-muted">{t("nothingRead")}</p>
      )}
      {flags.length > 0 && (
        <div className="text-sm">
          <p className="font-medium text-danger-fg">{t("flags", { count: flags.length })}</p>
          <ul className="mt-1 list-disc ps-5 text-default">
            {flags.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
