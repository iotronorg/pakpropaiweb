"use client";

/**
 * FE-BILL-001…003 — SCR-ORG-110 Billing, SCR-ORG-111 Invoices, SCR-ORG-112 Checkout result, at
 * /w/[orgId]/billing{,/invoices,/success}. `billing.manage` (owner, org admin) only.
 *
 * Prices come only from the catalogue (`billing/plans/`) in the organization's market currency; a plan
 * without a price there reads "price to be announced". Stripe markets go to Stripe Checkout; invoice
 * markets (PK) get "we will send an invoice" and the plan starts when staff record the payment.
 */
import { ArrowLeft, CheckCircle2, CreditCard, ExternalLink, FileText, Hourglass, Lock, Receipt } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Pagination } from "@/components/ui/Pagination";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDate, formatMoney, formatNumber, type AppLocale } from "@/lib/format";
import { getMarketConventions } from "@/lib/market/fallback";
import { useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import {
  BILLING_ERROR_CODES,
  INVOICE_PAGE_SIZE,
  METERS,
  PLAN_CODES,
  meterPercent,
  newIdempotencyKey,
  planRank,
  priceFor,
  stripeRedirect,
  useBillingUsage,
  useCheckout,
  useInvoices,
  usePlanCatalogue,
  usePortal,
  useRefreshBilling,
  useWithdrawInvoiceRequest,
  type BillingInvoice,
  type CataloguePlan,
  type InvoiceRequest,
  type Meter,
} from "./billing-api";

/* ── Shared ──────────────────────────────────────────────────────────────── */

function BillingLayout({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">{children}</div>;
}

function Header({ icon, title, subtitle, back, actions }: { icon: ReactNode; title: string; subtitle: string; back?: { href: string; label: string }; actions?: ReactNode }) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && (
          <Link
            href={back.href}
            className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
            {back.label}
          </Link>
        )}
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
          <span aria-hidden className="text-muted [&>svg]:size-6">
            {icon}
          </span>
          {title}
        </h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

/** Only owners and org admins; the backend refuses everyone else (`billing.forbidden`). */
function Gate({ children }: { children: ReactNode }) {
  const t = useTranslations("billing");
  const caps = useCapabilities();
  if (!caps.has("billing.manage")) return <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} />;
  return <>{children}</>;
}

/** A billing refusal in our words; anything else as the shared error text. */
function useBillingError() {
  const t = useTranslations("billing.errors");
  const fallback = useErrorMessage();
  return (e: unknown) => {
    const code = toApiError(e).code;
    return (BILLING_ERROR_CODES as readonly string[]).includes(code) ? t(code.replace("billing.", "")) : fallback(e);
  };
}

function useOrgCurrency(orgId: string): string {
  const { data: session } = useSession();
  const market = session?.memberships.find((m) => m.organization.id === orgId)?.organization.market;
  return getMarketConventions(market).currency;
}

function usePlanName() {
  const t = useTranslations("billing.plans");
  return (code: string, fallback?: string) => (t.has(code) ? t(code) : (fallback ?? code));
}

/** Opens the Stripe customer portal (Stripe markets with a subscription). */
function ManageButton() {
  const t = useTranslations("billing");
  const toast = useToast();
  const say = useBillingError();
  const portal = usePortal();
  return (
    <Button
      variant="secondary"
      icon={<ExternalLink aria-hidden className="size-4" />}
      loading={portal.isPending}
      onClick={() =>
        portal.mutate(undefined, {
          onSuccess: ({ url }) => stripeRedirect.to(url),
          onError: (e) => toast({ tone: "error", title: t("manageFailed"), description: say(e) }),
        })
      }
    >
      {t("manage")}
    </Button>
  );
}

/* ── SCR-ORG-110 Billing ─────────────────────────────────────────────────── */

export function BillingPage({ orgId }: { orgId: string }) {
  const t = useTranslations("billing");
  const canManage = useCapabilities().has("billing.manage");
  const usage = useBillingUsage(orgId, canManage);
  return (
    <BillingLayout>
      <Header
        icon={<CreditCard />}
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          canManage && (
            <>
              <Link href={`/w/${orgId}/billing/invoices`} className={buttonClasses("secondary")}>
                <FileText aria-hidden className="size-4" />
                {t("invoicesLink")}
              </Link>
              {/* UX-J11: only a card subscription can be managed; others got a 400 "no subscription". */}
              {usage.data?.has_subscription && <ManageButton />}
            </>
          )
        }
      />
      <Gate>
        <CheckoutCancelled orgId={orgId} />
        <CurrentPlan orgId={orgId} />
        <Plans orgId={orgId} />
      </Gate>
    </BillingLayout>
  );
}

/** UX-J11: Stripe's cancel returns here with `?checkout=cancelled`; say what that means, once. */
function CheckoutCancelled({ orgId }: { orgId: string }) {
  const t = useTranslations("billing.cancelled");
  const router = useRouter();
  if (useSearchParams().get("checkout") !== "cancelled") return null;
  return (
    <Alert
      tone="info"
      title={t("title")}
      action={
        <Button variant="ghost" size="sm" onClick={() => router.replace(`/w/${orgId}/billing`)}>
          {t("dismiss")}
        </Button>
      }
    >
      {t("body")}
    </Alert>
  );
}

function CurrentPlan({ orgId }: { orgId: string }) {
  const t = useTranslations("billing");
  const planName = usePlanName();
  const q = useBillingUsage(orgId);
  return (
    <Card>
      <CardHeader level={2} title={t("current.title")} actions={q.data && <StatusBadge tone="brand" label={planName(q.data.plan)} />} />
      <div className="px-4 pb-4">
        {q.isPending ? (
          <SkeletonRows rows={3} />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-3">
            {METERS.map((key) => {
              const m = q.data.usage[key];
              return m ? <MeterRow key={key} label={t(`meters.${key}`)} meter={m} /> : null;
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}

function MeterRow({ label, meter }: { label: string; meter: Meter }) {
  const t = useTranslations("billing.meters");
  const locale = useLocale() as AppLocale;
  const n = (v: number) => formatNumber(v, { locale });
  const pct = meterPercent(meter);
  const text = meter.limit === null ? t("unlimited", { used: n(meter.used) }) : t("of", { used: n(meter.used), limit: n(meter.limit) });
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-muted">{label}</span>
        {/* UX-AUD-120: the figure stays on one line ("0 من" / "500" split at 200 % zoom); the label wraps. */}
        <span className="shrink-0 whitespace-nowrap tabular-nums text-default">{text}</span>
      </div>
      {pct !== null && (
        <div
          role="meter"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.min(100, Math.round(pct))}
          aria-valuetext={text}
          className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <div
            className={cn("h-full rounded-full", pct >= 100 ? "bg-danger-solid" : pct >= 80 ? "bg-warning-solid" : "bg-brand-solid")}
            style={{ width: `${Math.min(100, pct)}%` }}
          />
        </div>
      )}
      {pct !== null && pct >= 80 && <p className="mt-1 text-xs text-muted">{t(pct >= 100 ? "reached" : "near")}</p>}
    </li>
  );
}

function Plans({ orgId }: { orgId: string }) {
  const t = useTranslations("billing");
  const toast = useToast();
  const say = useBillingError();
  const currency = useOrgCurrency(orgId);
  const catalogue = usePlanCatalogue(orgId);
  const usage = useBillingUsage(orgId);
  const checkout = useCheckout(orgId);
  const [choosing, setChoosing] = useState<string | null>(null);
  const request = usage.data?.invoice_request ?? null;
  const byInvoice = usage.data?.gateway === "manual";
  // One key per plan for this visit: a second click on the same plan repeats the same checkout.
  const keys = useRef(new Map<string, string>());

  const current = usage.data?.plan ?? catalogue.data?.current_plan ?? null;
  const plans = useMemo(
    () => [...(catalogue.data?.results ?? [])].sort((a, b) => planRank(a.code) - planRank(b.code)),
    [catalogue.data],
  );

  function choose(plan: string) {
    if (!keys.current.has(plan)) keys.current.set(plan, newIdempotencyKey());
    setChoosing(plan);
    checkout.mutate(
      { plan, key: keys.current.get(plan)! },
      {
        onSuccess: (answer) => {
          if (!("manual" in answer)) stripeRedirect.to(answer.checkout_url);
          else setChoosing(null);
        },
        onError: (e) => {
          setChoosing(null);
          toast({ tone: "error", title: t("checkoutFailed"), description: say(e) });
        },
      },
    );
  }

  return (
    <section aria-labelledby="billing-plans" className="space-y-3">
      <h2 id="billing-plans" className="text-lg font-semibold text-default">
        {t("plansTitle")}
      </h2>
      {request && <InvoiceRequested orgId={orgId} request={request} plan={plans.find((p) => p.code === request.plan)} currency={currency} />}
      {catalogue.isPending ? (
        <SkeletonRows rows={4} />
      ) : catalogue.error ? (
        <ErrorState error={catalogue.error} onRetry={() => catalogue.refetch()} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => (
            <PlanCard
              key={plan.code}
              plan={plan}
              currency={currency}
              isCurrent={plan.code === current}
              canChoose={plan.upgradeable && current !== null && planRank(plan.code) > planRank(current)}
              requested={request?.plan === plan.code}
              byInvoice={byInvoice}
              busy={choosing === plan.code}
              disabled={choosing !== null}
              onChoose={() => choose(plan.code)}
            />
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">{byInvoice ? t("downgradeNoteInvoice") : t("downgradeNote")}</p>
    </section>
  );
}

function PlanCard({
  plan,
  currency,
  isCurrent,
  canChoose,
  requested,
  byInvoice,
  busy,
  disabled,
  onChoose,
}: {
  plan: CataloguePlan;
  currency: string;
  isCurrent: boolean;
  canChoose: boolean;
  requested: boolean;
  byInvoice: boolean;
  busy: boolean;
  disabled: boolean;
  onChoose: () => void;
}) {
  const t = useTranslations("billing");
  const locale = useLocale() as AppLocale;
  const planName = usePlanName();
  const price = priceFor(plan, currency);
  const name = planName(plan.code, plan.name);
  const limit = (v: number | null | undefined) => (v === null || v === undefined ? t("limits.unlimited") : formatNumber(v, { locale }));
  return (
    <li className={cn("flex flex-col gap-3 rounded-card border bg-surface p-4", isCurrent ? "border-brand-solid" : "border-default")}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold text-default">{name}</h3>
        {isCurrent && <StatusBadge tone="brand" label={t("currentBadge")} />}
        {requested && !isCurrent && <StatusBadge tone="info" label={t("requestedBadge")} />}
      </div>
      <p className="text-lg font-semibold tabular-nums text-default">
        {plan.code === "trial"
          ? t("free")
          : price?.amount != null
            ? formatMoney(price.amount, price.currency, { locale, period: "month" })
            : t("priceTba")}
      </p>
      <dl className="space-y-1 text-sm">
        {(["max_agents", "max_inventory", "monthly_wa_tokens"] as const).map((k) => (
          <div key={k} className="flex justify-between gap-2">
            <dt className="text-muted">{t(`limits.${k}`)}</dt>
            <dd className="tabular-nums text-default">{limit(plan.limits[k])}</dd>
          </div>
        ))}
      </dl>
      {plan.contact_sales && <p className="text-xs text-muted">{t("contactSales")}</p>}
      {canChoose && !requested && (
        <Button
          className="mt-auto"
          loading={busy}
          disabled={disabled && !busy}
          onClick={onChoose}
          aria-label={byInvoice ? t("chooseInvoiceLabel", { plan: name }) : t("chooseLabel", { plan: name })}
        >
          {byInvoice ? t("chooseInvoice") : t("choose")}
        </Button>
      )}
    </li>
  );
}

/** Invoice markets (PK): no online payment; staff record the payment and the plan starts. UX-J11: the request
 * is kept (server) and shown until it is paid or withdrawn; the price only when the catalogue has one. */
function InvoiceRequested({ orgId, request, plan, currency }: { orgId: string; request: InvoiceRequest; plan?: CataloguePlan; currency: string }) {
  const t = useTranslations("billing");
  const locale = useLocale() as AppLocale;
  const planName = usePlanName();
  const toast = useToast();
  const say = useBillingError();
  const timeZone = useSession().data?.timeZone ?? undefined;
  const withdraw = useWithdrawInvoiceRequest(orgId);
  const [confirming, setConfirming] = useState(false);
  const name = planName(request.plan, plan?.name);
  const price = plan ? priceFor(plan, currency) : null;
  return (
    <Alert tone="info" title={t("invoice.title", { plan: name, date: formatDate(request.requested_at, { locale, timeZone }) })}>
      <p>
        {price?.amount != null
          ? t("invoice.bodyAmount", { amount: formatMoney(price.amount, price.currency, { locale, period: "month" }) })
          : t("invoice.body")}
      </p>
      <Button variant="secondary" size="sm" className="mt-2" onClick={() => setConfirming(true)}>
        {t("invoice.withdraw")}
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t("invoice.withdrawTitle", { plan: name })}
        description={t("invoice.withdrawBody")}
        confirmLabel={t("invoice.withdraw")}
        cancelLabel={t("invoice.keep")}
        onConfirm={() =>
          withdraw.mutateAsync().then(
            () => toast({ tone: "success", title: t("invoice.withdrawn") }),
            (e) => {
              if (toApiError(e).code === "billing.no_request") return; // already gone: the page shows that
              throw new Error(say(e));
            },
          )
        }
      />
    </Alert>
  );
}

/* ── SCR-ORG-111 Invoices ────────────────────────────────────────────────── */

const STATUS_TONES: Record<string, Tone> = { paid: "success", open: "warning", draft: "neutral", void: "neutral", uncollectible: "danger" };

export function InvoicesPage({ orgId }: { orgId: string }) {
  const t = useTranslations("billing");
  return (
    <BillingLayout>
      <Header icon={<Receipt />} title={t("invoices.title")} subtitle={t("invoices.subtitle")} back={{ href: `/w/${orgId}/billing`, label: t("back") }} />
      <Gate>
        <InvoiceList orgId={orgId} />
      </Gate>
    </BillingLayout>
  );
}

function InvoiceList({ orgId }: { orgId: string }) {
  const t = useTranslations("billing.invoices");
  const q = useInvoices(orgId);
  const [page, setPage] = useState(1);
  if (q.isPending) return <SkeletonRows rows={6} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} variant="page" />;
  if (q.data.length === 0) return <EmptyState icon={<Receipt />} title={t("empty.title")} description={t("empty.body")} />;
  const rows = q.data.slice((page - 1) * INVOICE_PAGE_SIZE, page * INVOICE_PAGE_SIZE);
  return (
    <Card>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <caption className="sr-only">{t("title")}</caption>
          <thead className="text-start text-xs text-muted">
            <tr className="border-b border-default">
              {(["date", "number", "description", "amount", "status", "download"] as const).map((c) => (
                <th key={c} scope="col" className={cn("px-4 py-2 font-medium", c === "amount" ? "text-end" : "text-start")}>
                  {c === "download" ? <span className="sr-only">{t(`cols.${c}`)}</span> : t(`cols.${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--ds-border-default)]">
            {rows.map((inv) => (
              <InvoiceRow key={inv.id} inv={inv} />
            ))}
          </tbody>
        </table>
      </div>
      <div className="px-4 pb-3">
        <Pagination page={page} pageSize={INVOICE_PAGE_SIZE} total={q.data.length} onPage={setPage} />
      </div>
    </Card>
  );
}

function InvoiceRow({ inv }: { inv: BillingInvoice }) {
  const t = useTranslations("billing.invoices");
  const tStatus = useTranslations("billing.invoices.status");
  const locale = useLocale() as AppLocale;
  const planName = usePlanName();
  const when = (iso: string | null) => formatDate(iso, { locale });
  const status = String(inv.status ?? "");
  const link = inv.invoice_pdf ?? inv.hosted_invoice_url;
  return (
    <tr>
      <td className="whitespace-nowrap px-4 py-3 text-default">{formatDate(new Date(inv.created * 1000), { locale })}</td>
      <td className="px-4 py-3">
        <bdi dir="ltr" className="font-mono text-xs text-default">
          {inv.number ?? "—"}
        </bdi>
      </td>
      <td className="px-4 py-3 text-muted">
        {inv.source === "manual"
          ? t("manualLine", { plan: planName(inv.plan ?? ""), from: when(inv.period_start), to: when(inv.period_end) })
          : t("stripeLine")}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-end tabular-nums text-default">{formatMoney(inv.amount_paid / 100, inv.currency, { locale })}</td>
      <td className="px-4 py-3">
        <StatusBadge tone={STATUS_TONES[status] ?? "neutral"} label={tStatus.has(status) ? tStatus(status) : status} />
      </td>
      <td className="px-4 py-3 text-end">
        {link ? (
          <a href={link} target="_blank" rel="noopener noreferrer" className={buttonClasses("ghost", "sm")}>
            <ExternalLink aria-hidden className="size-4" />
            {t("download")}
            <span className="sr-only">{t("downloadLabel", { number: inv.number ?? "" })}</span>
          </a>
        ) : (
          <span className="text-xs text-muted">{t("noDocument")}</span>
        )}
      </td>
    </tr>
  );
}

/* ── SCR-ORG-112 Checkout result ─────────────────────────────────────────── */

/** Stripe's webhook may land a few seconds after the return: read the plan again for up to a minute. */
const POLL_MS = 3000;
const POLL_TRIES = 20;

export function CheckoutResultPage({ orgId }: { orgId: string }) {
  const t = useTranslations("billing");
  return (
    <BillingLayout>
      <Header icon={<CreditCard />} title={t("result.title")} subtitle={t("result.subtitle")} back={{ href: `/w/${orgId}/billing`, label: t("back") }} />
      <Gate>
        <CheckoutResult orgId={orgId} />
      </Gate>
    </BillingLayout>
  );
}

function CheckoutResult({ orgId }: { orgId: string }) {
  const t = useTranslations("billing.result");
  const planName = usePlanName();
  const wanted = useSearchParams().get("plan") ?? "";
  const known = (PLAN_CODES as readonly string[]).includes(wanted);
  const usage = useBillingUsage(orgId);
  const refresh = useRefreshBilling(orgId);
  const [tries, setTries] = useState(0);
  const active = known && usage.data?.plan === wanted;

  useEffect(() => {
    if (!known || active || tries >= POLL_TRIES) return;
    const id = window.setTimeout(() => {
      refresh();
      setTries((n) => n + 1);
    }, POLL_MS);
    return () => window.clearTimeout(id);
  }, [known, active, tries, refresh]);

  const links = (
    <div className="flex flex-wrap gap-2">
      <Link href={`/w/${orgId}/billing`} className={buttonClasses("primary")}>
        {t("toBilling")}
      </Link>
      <Link href={`/w/${orgId}`} className={buttonClasses("secondary")}>
        {t("toHome")}
      </Link>
    </div>
  );

  if (usage.error) return <ErrorState error={usage.error} onRetry={() => usage.refetch()} variant="page" />;
  if (active)
    return (
      <EmptyState icon={<CheckCircle2 />} title={t("active.title", { plan: planName(wanted) })} description={t("active.body")} action={links} />
    );
  if (!known || tries >= POLL_TRIES)
    return <EmptyState icon={<Hourglass />} title={t("pending.title")} description={t("pending.later")} action={links} />;
  return (
    <div role="status" aria-live="polite">
      <EmptyState icon={<Hourglass />} title={t("pending.title")} description={t("pending.body", { plan: planName(wanted) })} />
    </div>
  );
}
