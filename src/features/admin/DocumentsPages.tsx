"use client";

/**
 * SCR-ADM-014 Documents read by OCR (FE-ADMIN-013, `admin.verification`).
 *
 * List: scans waiting for a person by default, by reading result and document type, newest first, 25 a
 * page (the backend answers every match at once). Detail: what the AI read with its confidence per field,
 * the warnings, and the review — confirm (correcting any field) or reject with a note; linking the scan to
 * a verification request. "The AI reads; a person decides" (backend T-4070). ID numbers stay masked: a
 * correction is typed in full.
 */
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { ownMessage, toApiError } from "@/lib/api/errors";
import type { DocumentScan } from "@/lib/api/generated/model/documentScan";
import { formatDateTime, formatNumber, formatPhone, formatRelative, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { Pager } from "./Pager";
import {
  MAX_FIELD,
  MAX_REVIEW_NOTE,
  REVIEWABLE,
  REVIEW_STATUSES,
  SCAN_STATUSES,
  UNLINKED_SCAN_LIMIT,
  changedFields,
  documentFilterQuery,
  fieldConfidence,
  initialValues,
  pageOfRows,
  readDocumentFilters,
  readReviewed,
  useDocument,
  useCertificate,
  useDocuments,
  useLinkDocument,
  useReviewDocument,
  useUnlinkedDocuments,
  type DocumentFilters,
  type ReviewableField,
} from "./documents-api";
import { VERIFICATION_PAGE_SIZE, maskId, useVerificationQueue, type Verification } from "./listings-api";
import { VerificationBadge, flagText } from "./VerificationPages";

const REVIEW_TONE: Record<string, Tone> = { pending: "warning", confirmed: "success", rejected: "neutral" };
const READ_TONE: Record<string, Tone> = { clean: "success", suspicious: "danger", unreadable: "warning" };

export const documentHref = (id: number) => `/admin/verification/documents/${id}`;

export function ReviewBadge({ status }: { status?: string | null }) {
  const t = useTranslations("admin.documents.review");
  const s = status ?? "pending";
  return <StatusBadge tone={REVIEW_TONE[s] ?? "neutral"} label={t.has(s) ? t(s as "pending") : s} />;
}

export function ReadingBadge({ status }: { status?: string | null }) {
  const t = useTranslations("admin.verification.document.status");
  if (!status) return null;
  return <StatusBadge tone={READ_TONE[status] ?? "neutral"} label={t.has(status) ? t(status as "clean") : status} />;
}

/** Document type in words; unknown types are shown as sent. */
export function useDocType() {
  const t = useTranslations("admin.verification.docType");
  return (type?: string | null) => (type && t.has(type) ? t(type as "other") : (type ?? "").replace(/_/g, " ") || "—");
}

function useLevel() {
  const t = useTranslations("admin.verification.document.level");
  return (value?: string | null) => {
    const l = (value ?? "").toLowerCase();
    return t.has(l) ? t(l as "high") : value || "—";
  };
}

const Phone = ({ value }: { value?: string | null }) => (value ? <span dir="ltr">{formatPhone(value)}</span> : <>—</>);

/* ── List ─────────────────────────────────────────────────────────────────── */

export function DocumentsPage() {
  const t = useTranslations("admin.documents");
  const tv = useTranslations("admin.verification");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const docType = useDocType();
  const level = useLevel();
  const filters = readDocumentFilters(search);
  const docs = useDocuments(filters);

  function update(next: Partial<DocumentFilters>) {
    router.replace(`${pathname}${documentFilterQuery({ ...filters, page: 1, ...next })}`);
  }

  const columns = useMemo<ColumnDef<DocumentScan>[]>(
    () => [
      {
        id: "document",
        header: t("col.document"),
        enableSorting: false,
        cell: ({ row }) => (
          <Link href={documentHref(row.original.id)} className="block min-w-0 font-medium text-default hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <span className="block">{docType(row.original.document_type)}</span>
            {row.original.owner_name && <bdi className="block truncate text-xs font-normal text-subtle">{row.original.owner_name}</bdi>}
          </Link>
        ),
      },
      { id: "sender", header: t("col.sender"), enableSorting: false, cell: ({ row }) => <span className="text-sm text-muted"><Phone value={row.original.submitter_phone} /></span> },
      {
        id: "reading",
        header: t("col.reading"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="flex flex-wrap items-center gap-1">
            <ReadingBadge status={row.original.status} />
            <span className="text-xs text-subtle">{level(row.original.confidence)}</span>
          </span>
        ),
      },
      {
        id: "flags",
        header: t("col.flags"),
        enableSorting: false,
        cell: ({ row }) =>
          row.original.red_flag_count > 0 ? <StatusBadge tone="danger" label={t("flags", { count: row.original.red_flag_count })} /> : <span className="text-sm text-subtle">—</span>,
      },
      { id: "review", header: t("col.review"), enableSorting: false, cell: ({ row }) => <ReviewBadge status={row.original.review_status} /> },
      {
        id: "request",
        header: t("col.request"),
        enableSorting: false,
        cell: ({ row }) => <span className="text-sm text-muted">{row.original.verification ? t("linked") : t("notLinked")}</span>,
      },
      {
        id: "received",
        header: t("col.received"),
        enableSorting: false,
        cell: ({ row }) => <span className="text-sm text-muted">{formatRelative(row.original.created_at, { locale, timeZone })}</span>,
      },
    ],
    [t, docType, level, locale, timeZone],
  );

  const page = docs.data ?? null;
  const typeOptions = useMemo(
    () => [{ value: "any", label: t("filter.anyType") }, ...Object.keys(tv.raw("docType") as Record<string, string>).map((k) => ({ value: k, label: tv(`docType.${k}` as "docType.other") }))],
    [t, tv],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t("filter.review")}>
          <Select
            value={filters.review}
            onValueChange={(v) => update({ review: v as DocumentFilters["review"] })}
            options={[...REVIEW_STATUSES.map((s) => ({ value: s, label: t(`review.${s}`) })), { value: "all", label: t("filter.all") }]}
          />
        </Field>
        <Field label={t("filter.reading")}>
          <Select
            value={filters.status || "any"}
            onValueChange={(v) => update({ status: v === "any" ? "" : v })}
            options={[{ value: "any", label: t("filter.anyReading") }, ...SCAN_STATUSES.map((s) => ({ value: s, label: t(`reading.${s}`) }))]}
          />
        </Field>
        <Field label={t("filter.type")}>
          <Select value={filters.type || "any"} onValueChange={(v) => update({ type: v === "any" ? "" : v })} options={typeOptions} />
        </Field>
      </div>

      {page && (
        <p className="text-sm text-muted" aria-live="polite">
          {t("count", { count: page.total, shown: formatNumber(page.total, { locale }) })}
        </p>
      )}

      <DataTable
        caption={t("caption")}
        data={page?.rows ?? []}
        columns={columns}
        getRowId={(d) => String(d.id)}
        loading={docs.isPending}
        error={docs.error}
        onRetry={() => void docs.refetch()}
        empty={<EmptyState title={filters.review === "pending" ? t("emptyPending") : t("empty")} description={filters.review === "pending" ? t("emptyHelp") : undefined} />}
        renderCard={(d) => (
          <Link href={documentHref(d.id)} className="block space-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <span className="block font-medium text-default">{docType(d.document_type)}</span>
            <span className="block text-xs text-subtle">
              {d.owner_name && (
                <>
                  <bdi>{d.owner_name}</bdi> ·{" "}
                </>
              )}
              {formatRelative(d.created_at, { locale, timeZone })}
            </span>
            <span className="flex flex-wrap gap-1">
              <ReviewBadge status={d.review_status} />
              <ReadingBadge status={d.status} />
              {d.red_flag_count > 0 && <StatusBadge tone="danger" label={t("flags", { count: d.red_flag_count })} />}
            </span>
          </Link>
        )}
      />

      {page && <Pager page={page.page} pages={page.pages} onPage={(p) => update({ page: p })} />}
    </div>
  );
}

/* ── Detail ───────────────────────────────────────────────────────────────── */

export function DocumentDetailPage({ id }: { id: number }) {
  const t = useTranslations("admin.documents");
  const tf = useTranslations("admin.documents.field");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const docType = useDocType();
  const level = useLevel();
  const doc = useDocument(id);
  const [notice, setNotice] = useState<string | null>(null);

  const back = (
    <Link href="/admin/verification/documents" className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default">
      <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
      {t("back")}
    </Link>
  );

  if (doc.isPending) {
    return (
      <div className="mx-auto max-w-5xl space-y-4" aria-busy="true">
        {back}
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (doc.isError || !doc.data) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        {back}
        {doc.isError ? <ErrorState error={doc.error} onRetry={() => void doc.refetch()} headingLevel={1} /> : <EmptyState title={t("notFound")} headingLevel={1} />}
      </div>
    );
  }

  const d = doc.data;
  const flags = flagText(d.red_flags);
  const reviewed = readReviewed(d.reviewed_fields);
  const shown: Partial<Record<ReviewableField, string>> = {
    owner_name: d.owner_name,
    cnic_number: maskId(d.cnic_number),
    property_address: d.property_address,
    area: d.area,
    registration_number: d.registration_number,
    issue_date: d.issue_date,
    authority: d.authority,
  };

  const facts: Array<[string, React.ReactNode]> = [
    [t("fact.sender"), <Phone key="p" value={d.submitter_phone} />],
    [t("fact.received"), formatDateTime(d.created_at, { locale, timeZone })],
    [t("fact.confidence"), level(d.confidence)],
    [
      t("fact.request"),
      d.verification ? (
        <Link key="r" className="underline" href={`/admin/verification/${encodeURIComponent(d.verification)}`}>
          {t("openRequest")}
        </Link>
      ) : (
        t("notLinked")
      ),
    ],
  ];
  if (d.reviewed_at) facts.push([t("fact.reviewed"), formatDateTime(d.reviewed_at, { locale, timeZone })]);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {back}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-default">{docType(d.document_type)}</h1>
            <ReviewBadge status={d.review_status} />
            <ReadingBadge status={d.status} />
          </div>
          <p className="mt-1 text-sm text-muted">{t("detailSubtitle")}</p>
        </div>
        <LinkToRequest d={d} onDone={setNotice} />
      </header>

      {notice && (
        <p role="status" className="rounded-card border border-default bg-surface px-4 py-3 text-sm text-default">
          {notice}
        </p>
      )}

      {flags.length > 0 && (
        <Alert tone="danger" title={t("flags", { count: flags.length })}>
          <ul className="mt-1 list-disc ps-5">
            {flags.map((f, i) => (
              <li key={i}>{f}</li>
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
        {d.review_note?.trim() && (
          <div className="mt-3 border-t border-default pt-3 text-sm">
            <p className="text-muted">{t("fact.note")}</p>
            <p dir="auto" className="whitespace-pre-line text-default">
              {d.review_note}
            </p>
          </div>
        )}
      </Card>

      <section className="space-y-3">
        <h2 id="read-heading" className="text-lg font-semibold text-default">
          {t("readTitle")}
        </h2>
        <Card className="overflow-x-auto p-0" tabIndex={0} role="region" aria-labelledby="read-heading">
          <table className="w-full text-sm">
            <thead className="bg-subtle text-start text-xs text-muted">
              <tr>
                <th scope="col" className="px-4 py-2 text-start font-medium">{t("col.field")}</th>
                <th scope="col" className="px-4 py-2 text-start font-medium">{t("col.read")}</th>
                <th scope="col" className="px-4 py-2 text-start font-medium">{t("col.confidence")}</th>
                {d.review_status === "confirmed" && <th scope="col" className="px-4 py-2 text-start font-medium">{t("col.confirmed")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-default">
              {REVIEWABLE.map((f) => {
                const c = fieldConfidence(d.field_confidence, f);
                const value = shown[f];
                const confirmed = reviewed.values[f];
                return (
                  <tr key={f}>
                    <th scope="row" className="px-4 py-2 text-start font-normal text-muted">{tf(f)}</th>
                    <td className="px-4 py-2 text-default">
                      {value?.trim() ? (
                        f === "cnic_number" ? <span dir="ltr">{value}</span> : <bdi>{value}</bdi>
                      ) : (
                        <span className="text-subtle">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2">{c == null ? <span className="text-subtle">—</span> : <Confidence value={c} />}</td>
                    {d.review_status === "confirmed" && (
                      <td className="px-4 py-2 text-default">
                        {confirmed?.trim() ? (f === "cnic_number" ? <span dir="ltr">{maskId(confirmed)}</span> : <bdi>{confirmed}</bdi>) : <span className="text-subtle">—</span>}
                        {reviewed.corrected.includes(f) && <StatusBadge className="ms-2" tone="info" label={t("corrected")} />}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
        {d.whatsapp_summary?.trim() && (
          <details className="text-sm">
            <summary className="cursor-pointer text-muted">{t("summary")}</summary>
            <p dir="auto" className="mt-2 whitespace-pre-line text-default">
              {d.whatsapp_summary}
            </p>
          </details>
        )}
      </section>

      {d.review_status === "pending" && <ReviewForm d={d} onDone={setNotice} />}
    </div>
  );
}

function Confidence({ value }: { value: number }) {
  const t = useTranslations("admin.documents");
  const locale = useLocale() as AppLocale;
  const pct = Math.round(value * 100);
  const tone: Tone = value >= 0.8 ? "success" : value >= 0.5 ? "warning" : "danger";
  return <StatusBadge tone={tone} label={t("percent", { value: formatNumber(pct, { locale }) })} />;
}

/* ── Review ───────────────────────────────────────────────────────────────── */

function useReviewError() {
  const t = useTranslations("admin.documents.error");
  const tu = useTranslations("ui");
  return (error: unknown): string => {
    const e = toApiError(error);
    if (e.code === "verification.already_reviewed" || e.status === 409) return t("alreadyReviewed");
    if (e.code === "verification.own_document") return t("ownDocument");
    if (e.code === "verification.not_found") return t("gone");
    return ownMessage(error) ?? tu(`error.message.${e.kind}`);
  };
}

function ReviewForm({ d, onDone }: { d: DocumentScan; onDone: (message: string) => void }) {
  const t = useTranslations("admin.documents.form");
  const tf = useTranslations("admin.documents.field");
  const message = useReviewError();
  const review = useReviewDocument(d.id);
  const initial = useMemo(() => initialValues(d), [d]);
  const [values, setValues] = useState(initial);
  const [note, setNote] = useState("");
  const [noteMissing, setNoteMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = changedFields(initial, values);
  const changedCount = Object.keys(changed).length;

  function run(decision: "confirm" | "reject") {
    setError(null);
    const n = note.trim();
    if (decision === "reject" && !n) return setNoteMissing(true);
    // mutateAsync: the form unmounts as soon as the reading is reviewed, and `mutate` callbacks then never run.
    review.mutateAsync({ decision, fields: decision === "confirm" ? changed : {}, note: n }).then(
      () => onDone(decision === "confirm" ? t("confirmed", { count: changedCount }) : t("rejected")),
      (e: unknown) => {
        if (toApiError(e).fieldError("note")) return setNoteMissing(true);
        setError(message(e));
      },
    );
  }

  const submit = (e: FormEvent) => (e.preventDefault(), run("confirm"));

  return (
    <section aria-labelledby="review-heading" className="space-y-3">
      <h2 id="review-heading" className="text-lg font-semibold text-default">
        {t("title")}
      </h2>
      <Card className="space-y-4 p-4">
        <p className="text-sm text-muted">{t("help")}</p>
        <form onSubmit={submit} noValidate className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {REVIEWABLE.map((f) => (
              <Field
                key={f}
                label={tf(f)}
                helper={
                  f === "cnic_number" ? (d.cnic_number ? t("idHelp", { masked: maskId(d.cnic_number) }) : t("emptyHelp")) : undefined
                }
              >
                <Input
                  dir={f === "cnic_number" || f === "registration_number" ? "ltr" : "auto"}
                  maxLength={MAX_FIELD}
                  autoComplete="off"
                  value={values[f] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [f]: e.target.value }))}
                />
              </Field>
            ))}
          </div>
          <Field label={t("note")} helper={t("noteHelp")} error={noteMissing ? t("noteRequired") : undefined}>
            <Textarea dir="auto" rows={2} maxLength={MAX_REVIEW_NOTE} value={note} onChange={(e) => (setNote(e.target.value), setNoteMissing(false))} />
          </Field>
          {error && <Alert tone="danger" title={error} />}
          <p className="text-sm text-muted" aria-live="polite">
            {t("changes", { count: changedCount })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={review.isPending && review.variables?.decision === "confirm"} disabled={review.isPending}>
              {changedCount > 0 ? t("confirmCorrected") : t("confirm")}
            </Button>
            <Button type="button" variant="secondary" loading={review.isPending && review.variables?.decision === "reject"} disabled={review.isPending} onClick={() => run("reject")}>
              {t("reject")}
            </Button>
          </div>
        </form>
      </Card>
    </section>
  );
}

/* ── Link to a request ────────────────────────────────────────────────────── */

function LinkToRequest({ d, onDone }: { d: DocumentScan; onDone: (message: string) => void }) {
  const t = useTranslations("admin.documents.link");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {d.verification ? t("change") : t("label")}
      </Button>
      {open && <LinkDialog d={d} onClose={() => setOpen(false)} onDone={onDone} />}
    </>
  );
}

function LinkDialog({ d, onClose, onDone }: { d: DocumentScan; onClose: () => void; onDone: (message: string) => void }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("admin.documents.link");
  const tv = useTranslations("admin.verification");
  const locale = useLocale() as AppLocale;
  const message = useReviewError();
  const [page, setPage] = useState(1);
  const queue = useVerificationQueue({ status: "pending", page });
  const link = useLinkDocument();
  const [chosen, setChosen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rows = (queue.data?.rows ?? []).filter((v) => v.id !== d.verification);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!chosen) return setError(t("choose"));
    setError(null);
    link.mutate(
      { scanId: d.id, verificationId: chosen },
      {
        onSuccess: (v: Verification) => {
          onDone(t("done", { listing: v.property_title || tv("untitled") }));
          onClose();
        },
        onError: (err) => setError(message(err)),
      },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !link.isPending && onClose()}>
      <DialogContent
        title={d.verification ? t("change") : t("label")}
        description={t("body")}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={link.isPending}>
              {t("cancel")}
            </Button>
            <Button type="submit" form="link-request" loading={link.isPending}>
              {t("submit")}
            </Button>
          </>
        }
      >
        <form id="link-request" onSubmit={submit} noValidate className="space-y-3">
          {queue.isPending ? (
            <Skeleton className="h-32 w-full" />
          ) : queue.isError ? (
            <ErrorState error={queue.error} onRetry={() => void queue.refetch()} />
          ) : rows.length === 0 ? (
            <p className="text-muted">{t("none")}</p>
          ) : (
            <fieldset>
              <legend className="mb-2 font-medium text-default">{t("legend")}</legend>
              <ul className="divide-y divide-default rounded-card border border-default">
                {rows.map((v) => (
                  <li key={v.id}>
                    <label className="flex cursor-pointer items-start gap-3 px-3 py-2 hover:bg-subtle">
                      <input type="radio" name="request" className="mt-1" value={v.id} checked={chosen === v.id} onChange={() => (setChosen(v.id), setError(null))} />
                      <span className="min-w-0">
                        <bdi className="block font-medium text-default">{v.property_title || tv("untitled")}</bdi>
                        <span className="block text-xs text-muted">
                          {v.property_city && (
                            <>
                              <bdi>{v.property_city}</bdi> ·{" "}
                            </>
                          )}
                          {tv("review.documents", { count: v.document_count })} · {formatDateTime(v.created_at, { locale, timeZone })}
                        </span>
                      </span>
                      <span className="ms-auto shrink-0">
                        <VerificationBadge status={v.status} />
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          )}
          {queue.data && queue.data.total > VERIFICATION_PAGE_SIZE && <Pager page={queue.data.page} pages={queue.data.pages} onPage={setPage} />}
          {error && <Alert tone="danger" title={error} />}
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ── On the verification review (SCR-ADM-013) ─────────────────────────────── */

/** "Link a document": scans not linked to any request, waiting ones first. */
export function LinkDocumentButton({ verificationId, onDone }: { verificationId: string; onDone: (message: string) => void }) {
  const t = useTranslations("admin.documents.attach");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        {t("label")}
      </Button>
      {open && <AttachDialog verificationId={verificationId} onClose={() => setOpen(false)} onDone={onDone} />}
    </>
  );
}

function AttachDialog({ verificationId, onClose, onDone }: { verificationId: string; onClose: () => void; onDone: (message: string) => void }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("admin.documents.attach");
  const locale = useLocale() as AppLocale;
  const docType = useDocType();
  const message = useReviewError();
  const docs = useUnlinkedDocuments(true);
  const link = useLinkDocument();
  const [page, setPage] = useState(1);
  const [chosen, setChosen] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = docs.data ? pageOfRows(docs.data.rows, page, 10) : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (chosen == null) return setError(t("choose"));
    setError(null);
    link.mutate(
      { scanId: chosen, verificationId },
      {
        onSuccess: () => {
          onDone(t("done"));
          onClose();
        },
        onError: (err) => setError(message(err)),
      },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !link.isPending && onClose()}>
      <DialogContent
        title={t("label")}
        description={t("body")}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={link.isPending}>
              {t("cancel")}
            </Button>
            <Button type="submit" form="attach-document" loading={link.isPending}>
              {t("submit")}
            </Button>
          </>
        }
      >
        <form id="attach-document" onSubmit={submit} noValidate className="space-y-3">
          {docs.isPending ? (
            <Skeleton className="h-32 w-full" />
          ) : docs.isError ? (
            <ErrorState error={docs.error} onRetry={() => void docs.refetch()} />
          ) : !shown || shown.total === 0 ? (
            <p className="text-muted">{t("none")}</p>
          ) : (
            <fieldset>
              <legend className="mb-2 font-medium text-default">{t("legend")}</legend>
              <ul className="divide-y divide-default rounded-card border border-default">
                {shown.rows.map((d) => (
                  <li key={d.id}>
                    <label className="flex cursor-pointer items-start gap-3 px-3 py-2 hover:bg-subtle">
                      <input type="radio" name="document" className="mt-1" value={d.id} checked={chosen === d.id} onChange={() => (setChosen(d.id), setError(null))} />
                      <span className="min-w-0">
                        <span className="block font-medium text-default">{docType(d.document_type)}</span>
                        <span className="block text-xs text-muted">
                          {d.owner_name && (
                            <>
                              <bdi>{d.owner_name}</bdi> ·{" "}
                            </>
                          )}
                          <Phone value={d.submitter_phone} /> · {formatDateTime(d.created_at, { locale, timeZone })}
                        </span>
                      </span>
                      <span className="ms-auto shrink-0">
                        <ReviewBadge status={d.review_status} />
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          )}
          {shown && <Pager page={shown.page} pages={shown.pages} onPage={setPage} />}
          {docs.data?.more && <p className="text-xs text-subtle">{t("limit", { count: UNLINKED_SCAN_LIMIT })}</p>}
          {error && <Alert tone="danger" title={error} />}
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The trust certificate of a passed request's listing. */
export function CertificateCard({ propertyId }: { propertyId: string }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("admin.documents.certificate");
  const locale = useLocale() as AppLocale;
  const cert = useCertificate(propertyId, true);
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="min-w-0">
        <h2 className="font-medium text-default">{t("title")}</h2>
        <p className="text-sm text-muted">
          {cert.isPending
            ? t("loading")
            : cert.isError
              ? t("error")
              : cert.data.state === "ready"
                ? cert.data.verifiedAt
                  ? t("ready", { date: formatDateTime(cert.data.verifiedAt, { locale, timeZone }) })
                  : t("readyNoDate")
                : cert.data.state === "generating"
                  ? t("generating")
                  : t("none")}
        </p>
      </div>
      {cert.data?.state === "ready" && (
        <a href={cert.data.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-fg underline">
          {t("open")}
          <ExternalLink aria-hidden className="size-3.5" />
          <span className="sr-only">{t("newTab")}</span>
        </a>
      )}
      {cert.isError && (
        <Button size="sm" variant="secondary" onClick={() => void cert.refetch()}>
          {t("retry")}
        </Button>
      )}
    </Card>
  );
}
