"use client";

/**
 * FE-ADMIN-018 billing & revenue (SCR-ADM-041, `/admin/billing`, `admin.billing`): payments received outside Stripe
 * (manual invoices), one organization's billing state, recording a payment, and the platform's revenue figures
 * (shared with Analytics). Recording activates the plan at once and can't be undone, so it is reviewed first.
 */
import type { ColumnDef } from "@tanstack/react-table";
import { Plus, Receipt } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { todayIn } from "@/features/analytics/range";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDate, formatDateTime, formatMoney, formatNumber, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { Header, useSetParams } from "./AiPages";
import { RevenueReport } from "./AnalyticsPage";
import { OrgPicker } from "./OrgPicker";
import { Pager } from "./Pager";
import {
  INVOICE_PAGE,
  INVOICE_PLANS,
  checkPayment,
  expectedPeriod,
  paymentBody,
  readInvoiceFilters,
  useInvoices,
  useOrgBilling,
  useRecordInvoice,
  useInvoiceRequests,
  type AdminInvoiceRequest,
  useSaveNote,
  type ManualInvoice,
  type OrgBillingState,
  type PaymentField,
  type PaymentInput,
} from "./billing-api";
import { PERIODS, readPeriod } from "./reports-api";

const STATUS_TONE: Record<string, "success" | "warning" | "danger" | "neutral"> = { active: "success", trialing: "neutral", past_due: "danger", incomplete: "warning", cancelled: "neutral" };

/** Plan, status and money in the reader's language; unknown values as sent. */
function useWords() {
  const t = useTranslations("admin.billing");
  const tp = useTranslations("home.plan.plans");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  return useMemo(
    () => ({
      plan: (v: string) => (tp.has(v) ? tp(v as "trial") : v),
      status: (v: string) => (t.has(`status.${v}`) ? t(`status.${v}` as "status.active") : v),
      gateway: (v: string | null) => (!v ? "—" : t.has(`gateway.${v}`) ? t(`gateway.${v}` as "gateway.manual") : v),
      // The backend takes any three characters as a currency; Intl refuses what isn't three letters.
      money: (amount: string, currency: string) => (/^[A-Za-z]{3}$/.test(currency) ? formatMoney(amount, currency, { locale }) : `${currency} ${formatNumber(amount, { locale })}`),
      day: (iso: string) => formatDate(iso, { locale, timeZone }),
      /** A plain date, or a day the backend made in UTC (a subscription's end): the same day for everyone. */
      utcDay: (iso: string) => formatDate(iso, { locale, timeZone: "UTC" }),
      full: (iso: string) => formatDateTime(iso, { locale, timeZone, withZone: true }),
    }),
    [t, tp, locale, timeZone],
  );
}

export function BillingPage() {
  const t = useTranslations("admin.billing");
  const ta = useTranslations("admin.analytics");
  const search = useSearchParams();
  const setParams = useSetParams();
  const words = useWords();
  const timeZone = useSession().data?.timeZone ?? undefined;
  const filters = readInvoiceFilters(new URLSearchParams(search.toString()));
  const period = readPeriod(search.get("period"));
  const invoices = useInvoices(filters, timeZone);
  const org = useOrgBilling(filters.org);
  const [recording, setRecording] = useState<{ org: string; orgName: string; plan: string } | null>(null);
  const [opened, setOpened] = useState<ManualInvoice | null>(null);
  const filter = (next: Record<string, string | null>) => setParams({ ...next, page: null });
  const filtered = Boolean(filters.org || filters.from || filters.to);
  const backwards = Boolean(filters.from && filters.to && filters.from > filters.to);

  const columns = useMemo<ColumnDef<ManualInvoice>[]>(
    () => [
      {
        id: "org",
        header: t("col.org"),
        enableSorting: false,
        meta: { label: t("col.org") },
        cell: ({ row: { original: i } }) => (
          <div className="min-w-0">
            <p className="font-medium text-default">
              <bdi>{i.organization_name}</bdi>
            </p>
            <p className="text-xs text-muted">{words.plan(i.plan)}</p>
          </div>
        ),
      },
      { id: "amount", header: t("col.amount"), enableSorting: false, meta: { label: t("col.amount"), align: "end" }, cell: ({ row: { original: i } }) => <span className="whitespace-nowrap tabular-nums">{words.money(i.amount, i.currency)}</span> },
      { id: "paid", header: t("col.paid"), enableSorting: false, meta: { label: t("col.paid") }, cell: ({ row: { original: i } }) => <time dateTime={i.paid_at}>{words.day(i.paid_at)}</time> },
      { id: "period", header: t("col.period"), enableSorting: false, meta: { label: t("col.period") }, cell: ({ row: { original: i } }) => <span className="text-sm">{t("range", { start: words.utcDay(i.period_start), end: words.utcDay(i.period_end) })}</span> },
      { id: "reference", header: t("col.reference"), enableSorting: false, meta: { label: t("col.reference") }, cell: ({ row: { original: i } }) => <bdi className="break-all text-sm">{i.reference}</bdi> },
      {
        id: "actions",
        header: () => <span className="sr-only">{t("col.actions")}</span>,
        enableSorting: false,
        meta: { label: t("col.actions") },
        cell: ({ row: { original: i } }) => <Details invoice={i} onOpen={() => setOpened(i)} />,
      },
    ],
    [t, words],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")}>
        <Button icon={<Plus aria-hidden className="size-4" />} onClick={() => setRecording({ org: filters.org, orgName: org.data?.name ?? "", plan: "" })}>
          {t("record")}
        </Button>
      </Header>

      <InvoiceRequests onRecord={(r) => setRecording({ org: r.organization_id, orgName: r.organization_name, plan: r.plan })} />

      <section className="space-y-4" aria-labelledby="billing-invoices">
        <h2 id="billing-invoices" className="text-lg font-semibold text-default">
          {t("invoices")}
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <OrgPicker value={filters.org} valueName={org.data?.name} label={t("filter.org")} onChange={(id) => filter({ org: id || null })} />
          <Field label={t("filter.from")} error={backwards ? t("filter.backwards") : undefined}>
            <Input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => filter({ from: e.target.value || null })} />
          </Field>
          <Field label={t("filter.to")}>
            <Input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => filter({ to: e.target.value || null })} />
          </Field>
        </div>

        {filters.org &&
          (org.isPending ? (
            <Skeleton className="h-36 w-full" />
          ) : org.error ? (
            toApiError(org.error).status === 404 ? (
              <Alert tone="warning" title={t("org.missing")} />
            ) : (
              <ErrorState error={org.error} onRetry={() => void org.refetch()} />
            )
          ) : (
            <OrgCard state={org.data} />
          ))}

        <DataTable
          caption={t("caption")}
          data={invoices.data?.results ?? []}
          columns={columns}
          getRowId={(i) => i.id}
          loading={invoices.isPending}
          error={invoices.error}
          onRetry={() => void invoices.refetch()}
          empty={<EmptyState icon={<Receipt />} title={filtered ? t("emptyFiltered") : t("empty.title")} description={filtered ? undefined : t("empty.body")} />}
          renderCard={(i) => (
            <div className="space-y-1">
              <p className="font-medium text-default">
                <bdi>{i.organization_name}</bdi>
              </p>
              <p className="text-sm tabular-nums">
                {words.money(i.amount, i.currency)} · {words.plan(i.plan)}
              </p>
              <p className="text-xs text-muted">{t("range", { start: words.utcDay(i.period_start), end: words.utcDay(i.period_end) })}</p>
              <Details invoice={i} onOpen={() => setOpened(i)} />
            </div>
          )}
        />
        <Pager page={filters.page} pages={Math.ceil((invoices.data?.count ?? 0) / INVOICE_PAGE)} onPage={(p) => setParams({ page: p > 1 ? String(p) : null })} />
      </section>

      <section className="space-y-4" aria-labelledby="billing-revenue">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="billing-revenue" className="text-lg font-semibold text-default">
              {ta("revenue.title")}
            </h2>
            <p className="text-sm text-muted">
              {ta("revenue.help")} {t("revenueNote")}
            </p>
          </div>
          <div className="w-48">
            <Field label={ta("period")}>
              <Select value={period} onValueChange={(v) => setParams({ period: v === "weekly" ? null : v })} options={PERIODS.map((p) => ({ value: p, label: ta(`periods.${p}`) }))} />
            </Field>
          </div>
        </div>
        <RevenueReport period={period} />
      </section>

      {recording && <RecordDialog org={recording.org} orgName={recording.orgName} plan={recording.plan} onClose={() => setRecording(null)} />}
      {opened && <InvoiceDialog invoice={opened} onClose={() => setOpened(null)} />}
    </div>
  );
}

function Details({ invoice, onOpen }: { invoice: ManualInvoice; onOpen: () => void }) {
  const t = useTranslations("admin.billing");
  return (
    <Button size="sm" variant="secondary" onClick={onOpen} aria-label={t("detailsFor", { reference: invoice.reference })}>
      {t("details")}
    </Button>
  );
}

function Facts({ rows }: { rows: Array<[string, ReactNode]> }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 break-words text-default">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const USAGE = ["agents", "inventory", "wa_tokens"] as const;

function OrgCard({ state: s }: { state: OrgBillingState }) {
  const t = useTranslations("admin.billing.org");
  const tp = useTranslations("home.plan");
  const locale = useLocale() as AppLocale;
  const words = useWords();
  const canOrgs = useCan("admin.orgs.read");
  const sub = s.subscription;
  const n = (v: number) => formatNumber(v, { locale });
  const usage = USAGE.flatMap((k): Array<[string, ReactNode]> => {
    const u = s.usage?.[k];
    if (!u) return [];
    const note = u.limit === null || u.used < u.limit * 0.8 ? "" : tp(u.used >= u.limit ? "reached" : "near");
    return [[tp(k), (u.limit === null ? tp("unlimited", { used: n(u.used) }) : tp("of", { used: n(u.used), limit: n(u.limit) })) + (note && ` · ${note}`)]];
  });
  return (
    <Card>
      <CardHeader
        title={s.name}
        level={3}
        actions={
          canOrgs && (
            <Link href={`/admin/organizations/${encodeURIComponent(s.organization_id)}`} className="text-sm text-brand-fg hover:underline">
              {t("open")}
            </Link>
          )
        }
      />
      <div className="p-4">
        <Facts
          rows={[
            [t("plan"), words.plan(s.plan)],
            [t("paysBy"), words.gateway(s.gateway)],
            [t("market"), [s.market, s.currency].filter(Boolean).join(" · ") || "—"],
            [t("subscription"), sub ? <StatusBadge tone={STATUS_TONE[sub.status] ?? "neutral"} label={words.status(sub.status)} /> : t("none")],
            ...(sub?.current_period_end ? [[sub.cancel_at_period_end ? t("endsOn") : t("paidUntil"), words.utcDay(sub.current_period_end)] as [string, ReactNode]] : []),
            ...usage,
          ]}
        />
      </div>
    </Card>
  );
}

/** One invoice; only its note can change. */
function InvoiceDialog({ invoice: i, onClose }: { invoice: ManualInvoice; onClose: () => void }) {
  const t = useTranslations("admin.billing");
  const tu = useTranslations("ui");
  const words = useWords();
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const save = useSaveNote();
  const [note, setNote] = useState(i.note);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (note.trim() === i.note) return onClose();
    save.mutate(
      { id: i.id, note: note.trim() },
      {
        onSuccess: () => {
          toast({ tone: "success", title: t("note.saved") });
          onClose();
        },
      },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !save.isPending && onClose()}>
      <DialogContent
        title={t("invoiceTitle", { reference: i.reference })}
        description={t("invoiceBody")}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
              {tu("cancel")}
            </Button>
            <Button type="submit" form="invoice-note" loading={save.isPending}>
              {t("note.save")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Facts
            rows={[
              [t("col.org"), <bdi key="o">{i.organization_name}</bdi>],
              [t("org.plan"), words.plan(i.plan)],
              [t("col.amount"), words.money(i.amount, i.currency)],
              [t("col.paid"), words.full(i.paid_at)],
              [t("col.period"), t("range", { start: words.utcDay(i.period_start), end: words.utcDay(i.period_end) })],
              [t("recordedBy"), i.recorded_by_name ? <bdi key="r">{i.recorded_by_name}</bdi> : "—"],
              [t("recordedOn"), words.full(i.created_at)],
            ]}
          />
          <form id="invoice-note" onSubmit={submit}>
            <Field label={t("note.label")} helper={t("note.help")}>
              <Textarea value={note} maxLength={500} rows={3} onChange={(e) => setNote(e.target.value)} />
            </Field>
          </form>
          {save.error && <Alert tone="danger" title={t("note.failed")}>{errorMessage(save.error)}</Alert>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

const SERVER_FIELD: Record<string, PaymentField> = { organization_id: "org", plan: "plan", months: "months", amount: "amount", currency: "currency", reference: "reference", paid_at: "paid", note: "note" };

/** Record a payment: the form, then a review of what it will do. */
/** UX-J11 (owner 2026-12-17): organizations that asked to pay a plan by invoice, oldest first. Hidden when none. */
function InvoiceRequests({ onRecord }: { onRecord: (r: AdminInvoiceRequest) => void }) {
  const t = useTranslations("admin.billing.requests");
  const words = useWords();
  const q = useInvoiceRequests();
  if (q.isPending || (q.data && q.data.length === 0)) return null;
  return (
    <section className="space-y-3" aria-labelledby="billing-requests">
      <div>
        <h2 id="billing-requests" className="text-lg font-semibold text-default">
          {t("title", { count: q.data?.length ?? 0 })}
        </h2>
        <p className="text-sm text-muted">{t("body")}</p>
      </div>
      {q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <Card>
          <ul className="divide-y divide-default">
            {q.data.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-default">
                    <bdi>{r.organization_name}</bdi> · {words.plan(r.plan)}
                  </p>
                  <p className="text-xs text-muted">
                    {r.requested_by_name
                      ? t.rich("meta", { by: () => <bdi>{r.requested_by_name}</bdi>, date: words.day(r.requested_at) })
                      : t("metaNoBy", { date: words.day(r.requested_at) })}
                    {r.amount != null && ` · ${words.money(String(r.amount), r.currency)}`}
                  </p>
                </div>
                <Button size="sm" onClick={() => onRecord(r)} aria-label={t("recordFor", { name: r.organization_name })}>
                  {t("record")}
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  );
}

function RecordDialog({ org, orgName, plan = "", onClose }: { org: string; orgName: string; plan?: string; onClose: () => void }) {
  const t = useTranslations("admin.billing.form");
  const tb = useTranslations("admin.billing");
  const tu = useTranslations("ui");
  const words = useWords();
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const timeZone = useSession().data?.timeZone ?? undefined;
  const today = todayIn(timeZone);
  const record = useRecordInvoice();
  const [v, setV] = useState<PaymentInput>({ org, plan, months: "1", amount: "", currency: "", reference: "", paid: today, note: "" });
  const [errors, setErrors] = useState<Partial<Record<PaymentField, string>>>({});
  const [failure, setFailure] = useState<{ title: string; body: string } | null>(null);
  const [review, setReview] = useState(false);
  const state = useOrgBilling(v.org);
  const stripe = state.data?.gateway === "stripe";
  // The organization's own currency until the person types another.
  const full: PaymentInput = { ...v, currency: v.currency || (state.data?.currency ?? "") };
  const set = (k: PaymentField, value: string) => {
    setV((x) => ({ ...x, [k]: value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
    setFailure(null);
  };

  function toReview(e: FormEvent) {
    e.preventDefault();
    const local = checkPayment(full, today);
    setErrors(Object.fromEntries(Object.entries(local).map(([k, p]) => [k, t(`error.${p}`)])));
    if (Object.keys(local).length === 0 && state.data && !stripe) setReview(true);
  }

  async function confirm() {
    if (record.isPending) return;
    setFailure(null);
    try {
      await record.mutateAsync(paymentBody(full, today, timeZone));
      toast({ tone: "success", title: t("done", { name: state.data?.name ?? "", plan: words.plan(full.plan) }) });
      onClose();
    } catch (err) {
      const e = toApiError(err);
      // Nobody knows whether it was saved. The reference is unique, so sending it again can't record it twice.
      if (e.kind === "network" || e.kind === "server") return setFailure({ title: t("unsureTitle"), body: t("unsure") });
      setReview(false);
      if (e.code === "billing.invoice_duplicate") return setErrors({ reference: t("error.duplicate") });
      const byField: Partial<Record<PaymentField, string>> = {};
      for (const [f, k] of Object.entries(SERVER_FIELD)) {
        const m = e.fieldError(f);
        if (m) byField[k] = m;
      }
      setErrors(byField);
      if (Object.keys(byField).length === 0) setFailure({ title: t("failed"), body: e.status === 404 ? tb("org.missing") : errorMessage(err) });
    }
  }

  const alert = <div aria-live="polite">{failure && <Alert tone="danger" title={failure.title}>{failure.body}</Alert>}</div>;

  return (
    <Dialog open onOpenChange={(o) => !o && !record.isPending && onClose()}>
      <DialogContent
        size="lg"
        title={review ? t("reviewTitle") : t("title")}
        description={review ? t("reviewBody") : t("body")}
        footer={
          review ? (
            <>
              <Button variant="secondary" onClick={() => setReview(false)} disabled={record.isPending}>
                {t("back")}
              </Button>
              <Button onClick={() => void confirm()} loading={record.isPending}>
                {t("confirm")}
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={onClose}>
                {tu("cancel")}
              </Button>
              <Button type="submit" form="payment-form" disabled={stripe || (v.org !== "" && !state.data)}>
                {t("review")}
              </Button>
            </>
          )
        }
      >
        {review && state.data ? (
          <div className="space-y-4">
            <Review v={full} state={state.data} />
            {alert}
          </div>
        ) : (
          <form id="payment-form" onSubmit={toReview} noValidate className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <OrgPicker
                value={v.org}
                valueName={state.data?.name ?? orgName}
                label={t("org")}
                invalid={errors.org}
                onChange={(id) => {
                  set("org", id);
                  setV((x) => ({ ...x, currency: "" })); // the next organization's own
                }}
              />
              {v.org !== "" && state.isLoading && <Skeleton className="h-5 w-2/3" />}
              {state.error && (toApiError(state.error).status === 404 ? <Alert tone="warning" title={tb("org.missing")} /> : <ErrorState error={state.error} onRetry={() => void state.refetch()} />)}
              {stripe && <Alert tone="warning" title={t("stripeTitle")}>{t("stripe")}</Alert>}
            </div>
            <Field label={t("plan")} error={errors.plan} required>
              <Select value={v.plan} placeholder={t("choosePlan")} onValueChange={(p) => set("plan", p)} options={INVOICE_PLANS.map((p) => ({ value: p, label: words.plan(p) }))} />
            </Field>
            <Field label={t("months")} helper={t("monthsHelp")} error={errors.months} required>
              <Input dir="ltr" inputMode="numeric" maxLength={2} autoComplete="off" value={v.months} onChange={(e) => set("months", e.target.value)} />
            </Field>
            <Field label={t("amount")} helper={t("amountHelp")} error={errors.amount} required>
              <Input dir="ltr" inputMode="decimal" maxLength={20} autoComplete="off" value={v.amount} onChange={(e) => set("amount", e.target.value)} />
            </Field>
            <Field label={t("currency")} error={errors.currency} required>
              <Input dir="ltr" maxLength={3} autoComplete="off" value={full.currency} onChange={(e) => set("currency", e.target.value.toUpperCase())} />
            </Field>
            <Field label={t("reference")} helper={t("referenceHelp")} error={errors.reference} required>
              <Input maxLength={100} autoComplete="off" value={v.reference} onChange={(e) => set("reference", e.target.value)} />
            </Field>
            <Field label={t("paid")} error={errors.paid} required>
              <Input type="date" max={today} value={v.paid} onChange={(e) => set("paid", e.target.value)} />
            </Field>
            <div className="sm:col-span-2">
              <Field label={tb("note.label")} helper={tb("note.help")} error={errors.note}>
                <Textarea maxLength={500} rows={2} value={v.note} onChange={(e) => set("note", e.target.value)} />
              </Field>
            </div>
            <div className="sm:col-span-2">{alert}</div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Review({ v, state }: { v: PaymentInput; state: OrgBillingState }) {
  const t = useTranslations("admin.billing.form");
  const tb = useTranslations("admin.billing");
  const words = useWords();
  const p = expectedPeriod(state.subscription, Number(v.months));
  const changes = p.continues && state.plan !== v.plan;
  return (
    <>
      <Facts
        rows={[
          [t("org"), <bdi key="o">{state.name}</bdi>],
          [t("plan"), words.plan(v.plan)],
          [t("amount"), words.money(v.amount.replace(/[,\s]/g, ""), v.currency)],
          [t("expected"), tb("range", { start: words.utcDay(p.start), end: words.utcDay(p.end) })],
          [t("reference"), <bdi key="r">{v.reference.trim()}</bdi>],
          [t("paid"), words.utcDay(v.paid)],
        ]}
      />
      <Alert tone="warning" title={t("effectTitle")}>
        <p>{t("effect", { plan: words.plan(v.plan) })}</p>
        {changes && <p className="mt-1">{t("replaces", { from: words.plan(state.plan), to: words.plan(v.plan), date: words.utcDay(p.start) })}</p>}
      </Alert>
    </>
  );
}
