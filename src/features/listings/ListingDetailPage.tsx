"use client";

/**
 * SCR-ORG-062 Listing detail (read-only v1) + FE-PROP-006 status change.
 *
 * Shows what the backend returns for `properties/{id}/`. Managing actions
 * appear only when `GET transitions/` succeeds (owner, listing agent, org
 * owner/admin, staff); its `allowed` list is the only source of which status
 * changes are offered. Tabs: Overview, Photos (managers), Insights,
 * Investment (sale listings with a price, FE-AI-005), Verification (managers), Similar, Activity (managers) — FE-PROP-008.
 */
import { ArrowLeft, ImageOff, RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { UseMutationResult } from "@tanstack/react-query";
import { Button, buttonClasses } from "@/components/ui/Button";
import { RadioGroup } from "@/components/ui/Choice";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge, statusTone } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { useSubtypeName } from "@/lib/labels";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDate, formatDateTime, formatMoney, formatNumber, type AppLocale } from "@/lib/format";
import { listingPrice, listingSize } from "@/lib/listings";
import { marketName, useMarketConfig } from "@/lib/market/api";
import { useSession } from "@/lib/session/use-session";
import { AppealListing } from "@/features/listing-appeal/AppealListing";
import { useListing, useListingLifecycle, useTransitionListing, type ListingDetail, type ListingTransitionRow } from "./api";
import { lifecycleOptions, PUBLISH_FIELDS, type LifecycleOption } from "./lifecycle";
import { EMPTY_INPUTS, canInvest } from "./investment";
import { InvestmentTab } from "./InvestmentTab";
import { InsightsTab, SimilarTab, VerificationTab } from "./ListingInsights";
import { AttributeFacts } from "./ListingAttributes";
import { ListingPhotos } from "./ListingPhotos";
import { ListingsNoAccess, useListingsAllowed } from "./ListingsPage";
import { licenceCodeKey } from "./licence-codes";
import { REASON_CODES, type ReasonCode } from "@/features/moderation/rules";

type T = ReturnType<typeof useTranslations<"listings">>;

export function ListingDetailPage({ orgId, listingId }: { orgId: string; listingId: string }) {
  if (!useListingsAllowed()) return <ListingsNoAccess />;
  return <ListingDetail orgId={orgId} listingId={listingId} />;
}

function ListingDetail({ orgId, listingId }: { orgId: string; listingId: string }) {
  const t = useTranslations("listings");
  const tm = useTranslations("moderation");
  const locale = useLocale() as AppLocale;
  const listing = useListing(orgId, listingId);
  const lifecycle = useListingLifecycle(orgId, listingId, listing.data);
  const transition = useTransitionListing(orgId, listingId);
  const [changing, setChanging] = useState(false);
  const [tab, setTab] = useState<string | null>(null);
  const [investment, setInvestment] = useState(EMPTY_INPUTS);
  const initialTab = useSearchParams()?.get("tab") ?? null; // null outside the App Router (tests, embeds)
  const back = (
    <Link href={`/w/${orgId}/listings`} className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default">
      <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />
      {t("detail.back")}
    </Link>
  );

  if (listing.isPending) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-6" aria-busy>
        {back}
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="aspect-[16/7] w-full rounded-card" />
      </div>
    );
  }
  if (listing.error) {
    const e = toApiError(listing.error);
    return (
      <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-6">
        {back}
        {e.kind === "not_found" ? (
          <EmptyState headingLevel={1} title={t("detail.notFoundTitle")} description={t("detail.notFoundBody")} />
        ) : (
          <ErrorState headingLevel={1} error={listing.error} onRetry={() => listing.refetch()} variant="page" />
        )}
      </div>
    );
  }

  const p = listing.data;
  const manage = lifecycle.data ?? null;
  const invest = canInvest(p);
  const options = manage ? lifecycleOptions(p.status, manage.allowed) : [];

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
      {back}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-default"><bdi>{p.title}</bdi></h1>
            <StatusBadge tone={statusTone("listing", p.status)} label={statusLabel(t, p.status)} />
          </div>
          <p className="mt-1 text-sm text-muted">
            <bdi>{[p.location, p.city].filter(Boolean).join(", ")}</bdi> · <span dir="ltr">{p.ref_no}</span>
          </p>
        </div>
        {manage && (
          <div className="flex flex-wrap gap-2">
            <Link href={p.status === "draft" ? `/w/${orgId}/listings/new?draft=${encodeURIComponent(listingId)}` : `/w/${orgId}/listings/${encodeURIComponent(listingId)}/edit`} className={buttonClasses("secondary")}>
              {p.status === "draft" ? t("detail.continueDraft") : t("detail.edit")}
            </Link>
            {options.length > 0 && <Button onClick={() => setChanging(true)}>{t("lifecycle.change")}</Button>}
          </div>
        )}
      </header>

      {/* UX-AUD-027 (owner): who may change a listing stays as is; say so to everyone else (e.g. the assigned agent). */}
      {lifecycle.isSuccess && !manage && p.status !== "draft" && <p className="text-sm text-muted">{t("detail.cantManage")}</p>}
      {p.status === "pending_review" && <Alert tone="warning" title={t("detail.pendingTitle")}>{t("detail.pendingBody")}</Alert>}
      {p.status === "suspended" && (
        <Alert
          tone="danger"
          title={t("detail.suspendedTitle")}
          action={manage ? <AppealListing listingId={listingId} orgId={orgId} state={manage.takedown?.appeal} /> : undefined}
        >
          {/* UX-J9: the moderator's reason and note were only in the notification. */}
          {manage?.takedown?.reason_code && (
            <p className="font-medium">{t("detail.takedownReason", { reason: reasonLabel(tm, manage.takedown.reason_code) })}</p>
          )}
          {manage?.takedown?.note && (
            <p>
              {t("detail.takedownNote")} <bdi>{manage.takedown.note}</bdi>
            </p>
          )}
          <p>{manage?.takedown?.appeal === "upheld" ? t("detail.suspendedBodyUpheld") : t("detail.suspendedBody")}</p>
        </Alert>
      )}

      {/* Controlled: a tab picked before the manage check finishes stays picked. */}
      <Tabs value={tabFor(tab ?? initialTab, Boolean(manage), invest)} onValueChange={setTab}>
        <TabsList aria-label={t("detail.sections")}>
          <TabsTrigger value="overview">{t("detail.tabs.overview")}</TabsTrigger>
          {manage && <TabsTrigger value="photos">{t("detail.tabs.photos", { count: p.images?.length ?? 0 })}</TabsTrigger>}
          <TabsTrigger value="insights">{t("detail.tabs.insights")}</TabsTrigger>
          {invest && <TabsTrigger value="investment">{t("detail.tabs.investment")}</TabsTrigger>}
          {manage && <TabsTrigger value="verification">{t("detail.tabs.verification")}</TabsTrigger>}
          <TabsTrigger value="similar">{t("detail.tabs.similar")}</TabsTrigger>
          {manage && <TabsTrigger value="activity">{t("detail.tabs.activity")}</TabsTrigger>}
        </TabsList>
        <TabsContent value="overview" className="mt-4">
          <Overview p={p} t={t} locale={locale} />
        </TabsContent>
        {manage && (
          <TabsContent value="photos" className="mt-4">
            <ListingPhotos orgId={orgId} listingId={listingId} images={p.images ?? []} />
          </TabsContent>
        )}
        <TabsContent value="insights" className="mt-4">
          <InsightsTab orgId={orgId} listing={p} manage={Boolean(manage)} />
        </TabsContent>
        {invest && (
          <TabsContent value="investment" className="mt-4">
            <InvestmentTab orgId={orgId} listing={p} inputs={investment} onChange={setInvestment} />
          </TabsContent>
        )}
        {manage && (
          <TabsContent value="verification" className="mt-4">
            <VerificationTab orgId={orgId} listing={p} />
          </TabsContent>
        )}
        <TabsContent value="similar" className="mt-4">
          <SimilarTab orgId={orgId} listingId={listingId} />
        </TabsContent>
        {manage && (
          <TabsContent value="activity" className="mt-4">
            <Activity rows={manage.history} t={t} locale={locale} />
          </TabsContent>
        )}
      </Tabs>

      {manage && (
        <StatusDialog
          open={changing}
          onOpenChange={setChanging}
          transition={transition}
          editHref={`/w/${orgId}/listings/${encodeURIComponent(listingId)}/edit`}
          from={p.status}
          options={options}
        />
      )}
    </div>
  );
}

const MANAGER_TABS = ["photos", "verification", "activity"];
const ALL_TABS = ["overview", "insights", "investment", "similar", ...MANAGER_TABS];

/** `?tab=` → a tab this viewer has; anything else opens Overview. */
function tabFor(tab: string | null, manage: boolean, invest: boolean): string {
  if (!tab || !ALL_TABS.includes(tab)) return "overview";
  if (tab === "investment" && !invest) return "overview";
  return MANAGER_TABS.includes(tab) && !manage ? "overview" : tab;
}

/** A moderation reason code in words; an unknown one as sent. */
function reasonLabel(tm: ReturnType<typeof useTranslations<"moderation">>, code: string): string {
  return (REASON_CODES as readonly string[]).includes(code) ? tm(`reasonCode.${code as ReasonCode}`) : code;
}

/** Moderators' audit reasons are stored as "code: note"; show the code in words (UX-J9). */
function readableReason(tm: ReturnType<typeof useTranslations<"moderation">>, reason: string): string {
  const m = /^([a-z]+): ?([\s\S]*)$/.exec(reason);
  if (!m || !(REASON_CODES as readonly string[]).includes(m[1]!)) return reason;
  const label = reasonLabel(tm, m[1]!);
  return m[2] ? `${label}: ${m[2]}` : label;
}

export function statusLabel(t: T, status: string): string {
  return t.has(`status.${status}`) ? t(`status.${status}`) : status.replace(/_/g, " ");
}

/* ── Overview ─────────────────────────────────────────────────────────────── */

export function Overview({ p, t, locale }: { p: ListingDetail; t: T; locale: AppLocale }) {
  const subtypeName = useSubtypeName();
  const timeZone = useSession().data?.timeZone ?? undefined;
  const market = useMarketConfig(p.country);
  const facts: Array<[string, ReactNode]> = [];
  const add = (label: string, value: ReactNode | null | undefined | false) => {
    if (value != null && value !== false && value !== "") facts.push([label, value]);
  };
  add(t("detail.facts.type"), [p.category && (t.has(`category.${p.category}`) ? t(`category.${p.category}`) : p.category), p.subtype && subtypeName(p.subtype)].filter(Boolean).join(" · ") || null);
  add(t("detail.facts.purpose"), p.purpose ? t(`purpose.${p.purpose}`) : null);
  add(t("detail.facts.size"), <bdi>{listingSize(p, { locale })}</bdi>);
  add(t("detail.facts.bedrooms"), p.bedrooms != null ? formatNumber(p.bedrooms, { locale }) : null);
  add(t("detail.facts.bathrooms"), p.bathrooms != null ? formatNumber(p.bathrooms, { locale }) : null);
  const money = (v: number | string | null | undefined) => (v == null || v === "" ? null : <bdi>{formatMoney(v, p.currency, { locale })}</bdi>);
  add(t("form.deposit"), money(p.deposit));
  add(t("form.serviceCharge"), money(p.service_charge));
  add(t("detail.facts.floor"), p.floor != null ? (p.total_floors ? t("detail.floorOf", { floor: p.floor, total: p.total_floors }) : String(p.floor)) : null);
  add(t("detail.facts.parking"), p.parking_spaces != null ? formatNumber(p.parking_spaces, { locale }) : null);
  add(t("detail.facts.yearBuilt"), p.year_built ? String(p.year_built) : null);
  add(t("detail.facts.verification"), t.has(`verification.${p.legal_status}`) ? t(`verification.${p.legal_status}`) : p.legal_status);
  add(t("detail.facts.aiScore"), p.ai_score != null ? formatNumber(p.ai_score, { locale }) : null);
  add(t("form.agent"), p.listing_agent?.name ? <bdi>{p.listing_agent.name}</bdi> : null);
  add(t("detail.facts.published"), p.published_at ? formatDate(p.published_at, { locale, timeZone }) : null);
  add(t("detail.facts.expires"), p.expires_at ? formatDate(p.expires_at, { locale, timeZone }) : null);
  add(t("detail.facts.added"), formatDate(p.created_at, { locale, timeZone }));

  const attributes = (p.attributes ?? {}) as Record<string, unknown>;
  const price = p.price_on_request ? t("priceOnRequest") : (listingPrice(p, { locale }) ?? "—");

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-5">
        <Gallery p={p} t={t} />
        <Card className="p-4">
          <h2 className="mb-2 text-base font-semibold text-default">{t("detail.description")}</h2>
          {p.description?.trim() ? (
            // Plain text (FRONTEND_ARCHITECTURE: no HTML from listings); keep the lister's line breaks.
            <p dir="auto" className="whitespace-pre-line text-sm text-default">{p.description}</p>
          ) : (
            <p className="text-sm text-muted">{t("detail.noDescription")}</p>
          )}
        </Card>
        {Object.values(attributes).some((v) => v != null && v !== "") && (
          <Card className="p-4">
            <h2 className="mb-2 text-base font-semibold text-default">{t("attributes.title", { market: marketName(market.code, market.name, locale) })}</h2>
            <AttributeFacts attributes={attributes} schema={market.schema} locale={locale} />
          </Card>
        )}
      </div>
      <aside className="space-y-4">
        <Card className="p-4">
          <p className="text-sm text-muted">{t("col.price")}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-default"><bdi>{price}</bdi></p>
          {p.price_negotiable && <p className="mt-1 text-xs text-muted">{t("detail.negotiable")}</p>}
        </Card>
        <Card className="p-4">
          <h2 className="sr-only">{t("detail.keyFacts")}</h2>
          <dl className="divide-y divide-default text-sm">
            {facts.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-2 first:pt-0 last:pb-0">
                <dt className="text-muted">{label}</dt>
                <dd className="text-end text-default">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </aside>
    </div>
  );
}

function Gallery({ p, t }: { p: ListingDetail; t: T }) {
  const images = [...(p.images ?? [])].filter((i) => i.url).sort((a, b) => a.order - b.order);
  if (images.length === 0) {
    return (
      <div className="flex aspect-[16/7] flex-col items-center justify-center gap-2 rounded-card border border-default bg-muted text-muted">
        <ImageOff aria-hidden className="size-6" />
        <span className="text-sm">{t("detail.noPhotos")}</span>
      </div>
    );
  }
  const [first, ...rest] = images;
  return (
    <div className="grid gap-2 sm:grid-cols-4">
      {/* eslint-disable-next-line @next/next/no-img-element -- photo hosts vary (media host, object storage) */}
      <img src={first.url!} alt={first.alt_text || first.caption || ""} className="aspect-[4/3] w-full rounded-card object-cover sm:col-span-4 lg:col-span-3 lg:row-span-2 lg:aspect-auto lg:h-full" />
      {rest.slice(0, 4).map((img) => (
        // eslint-disable-next-line @next/next/no-img-element -- see above
        <img key={img.id} src={img.thumbnail_url || img.url!} alt={img.alt_text || img.caption || ""} loading="lazy" className="hidden aspect-[4/3] w-full rounded-card object-cover sm:block" />
      ))}
    </div>
  );
}

/* ── Activity ─────────────────────────────────────────────────────────────── */

export function Activity({ rows, t, locale }: { rows: ListingTransitionRow[]; t: T; locale: AppLocale }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const tm = useTranslations("moderation");
  if (rows.length === 0) return <Card><EmptyState title={t("detail.noActivity")} /></Card>;
  return (
    <Card className="p-0">
      <ol className="divide-y divide-default">
        {rows.map((r, i) => (
          <li key={`${r.created_at}-${i}`} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 text-sm">
            <div className="min-w-0">
              <p className="text-default">
                {r.from_status
                  ? t("detail.moved", { from: statusLabel(t, r.from_status), to: statusLabel(t, r.to_status) })
                  : t("detail.created", { to: statusLabel(t, r.to_status) })}
              </p>
              <p className="text-xs text-muted">
                {t.has(`detail.actor.${r.actor_kind}`) ? t(`detail.actor.${r.actor_kind}`) : r.actor_kind}
                {r.reason ? <> · <bdi>{readableReason(tm, r.reason)}</bdi></> : null}
              </p>
            </div>
            <time dateTime={r.created_at} className="shrink-0 text-xs text-muted">{formatDateTime(r.created_at, { locale, timeZone })}</time>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/* ── Status change (FE-PROP-006) ──────────────────────────────────────────── */

/** What the status dialog needs from a transition mutation (workspace or platform console). */
export type ListingTransition = Pick<
  UseMutationResult<unknown, unknown, { to: string; reason: string }>,
  "mutate" | "isPending" | "error" | "reset"
>;

/** Also used by the platform console (FE-ADMIN-004), which passes its own mutation and no edit link. */
export function StatusDialog({
  open,
  onOpenChange,
  transition: mutation,
  editHref,
  from,
  options,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transition: ListingTransition;
  editHref?: string;
  from: string;
  options: LifecycleOption[];
}) {
  const t = useTranslations("listings");
  const toast = useToast();
  const [to, setTo] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const chosen = options.find((o) => o.to === to) ?? null;
  const error = mutation.error ? toApiError(mutation.error) : null;

  function reset(next: boolean) {
    if (!next) {
      setTo(null);
      setReason("");
      mutation.reset();
    }
    onOpenChange(next);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!chosen) return;
    mutation.mutate(
      { to: chosen.to, reason: reason.trim() },
      {
        onSuccess: () => {
          toast({ tone: "success", title: t(`lifecycle.done.${chosen.action}`) });
          reset(false);
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogContent
        title={t("lifecycle.title")}
        description={t("lifecycle.current", { status: statusLabel(t, from) })}
        footer={
          <>
            <Button variant="secondary" onClick={() => reset(false)}>{t("lifecycle.cancel")}</Button>
            <Button type="submit" form="listing-status-form" variant={chosen?.destructive ? "danger" : "primary"} disabled={!chosen} loading={mutation.isPending}>
              {chosen ? t(`lifecycle.actions.${chosen.action}.label`) : t("lifecycle.choose")}
            </Button>
          </>
        }
      >
        <form id="listing-status-form" onSubmit={submit} className="space-y-4">
          <Field label={t("lifecycle.choose")} group>
            <RadioGroup
              name="to"
              value={to ?? ""} // always controlled ("" = nothing chosen)
              onValueChange={(v) => { setTo(v); mutation.reset(); }}
              options={options.map((o) => ({
                value: o.to,
                label: t(`lifecycle.actions.${o.action}.label`),
                description: t(`lifecycle.actions.${o.action}.help`),
              }))}
            />
          </Field>
          <Field label={t("lifecycle.reason")} helper={t("lifecycle.reasonHelp")}>
            <Textarea value={reason} maxLength={500} rows={2} onChange={(e) => setReason(e.target.value)} />
          </Field>
          {error && <TransitionError error={error} t={t} editHref={editHref} />}
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TransitionError({ error, t, editHref }: { error: ReturnType<typeof toApiError>; t: T; editHref?: string }) {
  const errorMessage = useErrorMessage();
  // 400: the listing isn't complete enough to publish — list what's missing.
  const missing = Object.entries(error.fields);
  if (error.kind === "validation" && missing.length > 0) {
    return (
      <Alert tone="danger" title={t("lifecycle.incompleteTitle")}>
        <ul className="mt-1 list-disc ps-5">
          {missing.map(([field, messages]) => (
            <li key={field}>
              {licenceCodeKey(error, field) ? (
                t(`lifecycle.${licenceCodeKey(error, field)}` as never)
              ) : (
                <>
                  {(PUBLISH_FIELDS as readonly string[]).includes(field) ? t(`lifecycle.fields.${field as (typeof PUBLISH_FIELDS)[number]}`) : field.replace(/_/g, " ")}
                  {messages[0] ? `: ${messages[0]}` : ""}
                </>
              )}
            </li>
          ))}
        </ul>
        {editHref && (
          <p className="mt-2">
            <Link className="underline" href={editHref}>{t("lifecycle.incompleteHint")}</Link>
          </p>
        )}
      </Alert>
    );
  }
  // 409 (not allowed from here any more, e.g. someone else changed it) / 403: the server's sentence.
  return (
    <Alert tone="danger" title={error.kind === "conflict" ? t("lifecycle.conflictTitle") : t("lifecycle.failedTitle")}>
      {errorMessage(error)}
      {error.kind === "conflict" && (
        <span className="mt-1 flex items-center gap-1 text-xs"><RefreshCw aria-hidden className="size-3" />{t("lifecycle.conflictHint")}</span>
      )}
    </Alert>
  );
}
