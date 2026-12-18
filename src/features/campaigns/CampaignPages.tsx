"use client";

/**
 * FE-CAMP-001 — SCR-ORG-096 Campaigns, SCR-ORG-097 New campaign, SCR-ORG-098 Campaign detail, at
 * /w/[orgId]/campaigns{,/new,/[id]}. `campaigns.manage` (owner, org admin) only. See campaigns-api.ts.
 *
 * A campaign is an approved WhatsApp template sent from the organization's own number to a lead segment.
 * The backend sends only to leads that may be contacted and skips anyone who replied STOP; the pages say so
 * and never promise a recipient count before sending (the list is built when it goes out).
 */
import { ArrowLeft, CalendarClock, Lock, Megaphone, Pencil, Plus, Send, Trash2, XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Pagination } from "@/components/ui/Pagination";
import { Select } from "@/components/ui/Select";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Tabs, TabsContent, TabsList, TabsTrigger, useTabParam } from "@/components/ui/Tabs";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDateTime, formatMoney, formatNumber, formatZoneName, type AppLocale } from "@/lib/format";
import { getMarketConventions } from "@/lib/market/fallback";
import { useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import { isoToWall, wallToIso } from "@/features/calendar/time";
import { useWhatsAppConfig, whatsAppHealth } from "@/features/home/api";
import {
  AREA_MAX,
  AUDIENCES,
  CAMPAIGN_ERROR_CODES,
  CAMPAIGN_STATUSES,
  NAME_MAX,
  PAGE_SIZE,
  TIERS,
  VALUE_MAX,
  allowed,
  fillBody,
  toComponents,
  unsupported,
  useCampaign,
  useCampaignAction,
  useCampaignTemplates,
  useCampaigns,
  useProgress,
  useSaveCampaign,
  valueCount,
  valuesFrom,
  type Campaign,
  type CampaignAction,
  type CampaignStatus,
  type CampaignTemplate,
} from "./campaigns-api";

/* ── Shared ──────────────────────────────────────────────────────────────── */

const STATUS_TONES: Record<string, Tone> = {
  draft: "neutral",
  scheduled: "info",
  sending: "warning",
  sent: "success",
  cancelled: "neutral",
  failed: "danger",
};

function Layout({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">{children}</div>;
}

function Header({ title, subtitle, back, actions }: { title: string; subtitle?: string; back?: { href: string; label: string }; actions?: ReactNode }) {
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
          <Megaphone aria-hidden className="size-6 shrink-0 text-muted" />
          <span className="min-w-0 break-words">{title}</span>
        </h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

/** Owners and org admins only; the backend refuses everyone else (`campaigns.forbidden`). */
function Gate({ children }: { children: ReactNode }) {
  const t = useTranslations("campaigns");
  if (!useCapabilities().has("campaigns.manage")) return <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} />;
  return <>{children}</>;
}

/** A campaign refusal in our words; anything else as the shared error text. */
function useCampaignError() {
  const t = useTranslations("campaigns.errors");
  const fallback = useErrorMessage();
  return (e: unknown) => {
    const code = toApiError(e).code;
    return (CAMPAIGN_ERROR_CODES as readonly string[]).includes(code) ? t(code.replace(/^\w+\./, "")) : fallback(e);
  };
}

function useOrgCurrency(orgId: string): string {
  const { data: session } = useSession();
  const market = session?.memberships.find((m) => m.organization.id === orgId)?.organization.market;
  return getMarketConventions(market).currency;
}

function useTimeZone() {
  return useSession().data?.timeZone ?? undefined;
}

function StatusChip({ status }: { status: string }) {
  const t = useTranslations("campaigns.status");
  return <StatusBadge tone={STATUS_TONES[status] ?? "neutral"} label={t.has(status) ? t(status) : status} />;
}

/** "Warm leads · Lahore · budget 5,000,000–10,000,000" */
function useAudienceText(orgId: string) {
  const t = useTranslations("campaigns");
  const locale = useLocale() as AppLocale;
  const currency = useOrgCurrency(orgId);
  return (c: Pick<Campaign, "audience_filter" | "area_interest" | "budget_min" | "budget_max">) => {
    const parts = [t(`audience.${c.audience_filter ?? "all"}`)];
    if (c.area_interest) parts.push(t("audienceArea", { area: c.area_interest }));
    const money = (v: number) => formatMoney(v, currency, { locale });
    if (c.budget_min != null && c.budget_max != null) parts.push(t("budgetBetween", { min: money(c.budget_min), max: money(c.budget_max) }));
    else if (c.budget_min != null) parts.push(t("budgetFrom", { min: money(c.budget_min) }));
    else if (c.budget_max != null) parts.push(t("budgetUpTo", { max: money(c.budget_max) }));
    return parts.join(" · ");
  };
}

/** Template name as people read it ("spring_offer" → "spring offer"); a free-text campaign from the old page says so. */
function useMessageLabel() {
  const t = useTranslations("campaigns");
  return (c: Pick<Campaign, "meta_template_name">) => (c.meta_template_name ? c.meta_template_name.replace(/_/g, " ") : t("freeText"));
}

/* ── SCR-ORG-096 Campaigns ───────────────────────────────────────────────── */

const TABS = ["all", ...CAMPAIGN_STATUSES] as const;

export function CampaignsPage({ orgId }: { orgId: string }) {
  const t = useTranslations("campaigns");
  const canManage = useCapabilities().has("campaigns.manage");
  return (
    <Layout>
      <Header
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          canManage && (
            <Link href={`/w/${orgId}/campaigns/new`} className={buttonClasses("primary")}>
              <Plus aria-hidden className="size-4" />
              {t("new")}
            </Link>
          )
        }
      />
      <Gate>
        <CampaignList orgId={orgId} />
      </Gate>
    </Layout>
  );
}

function CampaignList({ orgId }: { orgId: string }) {
  const t = useTranslations("campaigns");
  const locale = useLocale() as AppLocale;
  const timeZone = useTimeZone();
  const audienceText = useAudienceText(orgId);
  const messageLabel = useMessageLabel();
  const [tab, setTab] = useTabParam(TABS, "status");
  const [page, setPage] = useState(1);
  const status = tab === "all" ? null : (tab as CampaignStatus);
  const q = useCampaigns(orgId, status, page);

  return (
    <Tabs
      value={tab}
      onValueChange={(v) => {
        setTab(v);
        setPage(1);
      }}
    >
      <TabsList aria-label={t("filterLabel")}>
        {TABS.map((s) => (
          <TabsTrigger key={s} value={s}>
            {s === "all" ? t("tabs.all") : t(`status.${s}`)}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={tab} className="mt-4">
        {q.isPending ? (
          <SkeletonRows rows={5} />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} variant="page" />
        ) : q.data.results.length === 0 ? (
          <EmptyState
            icon={<Megaphone />}
            title={status ? t("emptyFiltered.title") : t("empty.title")}
            description={status ? t("emptyFiltered.body") : t("empty.body")}
            action={
              !status && (
                <Link href={`/w/${orgId}/campaigns/new`} className={buttonClasses("primary")}>
                  {t("new")}
                </Link>
              )
            }
          />
        ) : (
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[44rem] text-sm">
                <caption className="sr-only">{t("title")}</caption>
                <thead className="text-xs text-muted">
                  <tr className="border-b border-default">
                    {(["name", "message", "audience", "status", "delivered", "created"] as const).map((c) => (
                      <th key={c} scope="col" className={cn("px-4 py-2 font-medium", c === "delivered" ? "text-end" : "text-start")}>
                        {t(`cols.${c}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ds-border-default)]">
                  {q.data.results.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3">
                        <Link
                          href={`/w/${orgId}/campaigns/${encodeURIComponent(c.id)}`}
                          className="font-medium text-default underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-focus"
                        >
                          <bdi>{c.name}</bdi>
                        </Link>
                        {c.status === "scheduled" && c.scheduled_at && (
                          <p className="text-xs text-muted">{t("scheduledFor", { when: formatDateTime(c.scheduled_at, { locale, timeZone }) })}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        <bdi>{messageLabel(c)}</bdi>
                      </td>
                      <td className="px-4 py-3 text-muted">{audienceText(c)}</td>
                      <td className="px-4 py-3">
                        <StatusChip status={c.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-end tabular-nums text-default">
                        {c.status === "draft" || c.status === "scheduled" || c.status === "cancelled"
                          ? "—"
                          : t("deliveredOf", { sent: formatNumber(c.sent_count, { locale }), total: formatNumber(c.recipient_count, { locale }) })}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDateTime(c.created_at, { locale, timeZone })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-3">
              <Pagination page={page} pageSize={PAGE_SIZE} total={q.data.count} onPage={setPage} />
            </div>
          </Card>
        )}
      </TabsContent>
    </Tabs>
  );
}

/* ── SCR-ORG-097 New campaign ────────────────────────────────────────────── */

export function NewCampaignPage({ orgId }: { orgId: string }) {
  const t = useTranslations("campaigns");
  const router = useRouter();
  return (
    <Layout>
      <Header title={t("newTitle")} subtitle={t("newSubtitle")} back={{ href: `/w/${orgId}/campaigns`, label: t("back") }} />
      <Gate>
        <Card>
          <div className="p-4">
            <CampaignForm orgId={orgId} onSaved={(c) => router.push(`/w/${orgId}/campaigns/${encodeURIComponent(c.id)}`)} />
          </div>
        </Card>
      </Gate>
    </Layout>
  );
}

type FormProps = { orgId: string; campaign?: Campaign; onSaved: (c: Campaign) => void; onCancel?: () => void };

function CampaignForm({ orgId, campaign, onSaved, onCancel }: FormProps) {
  const templates = useCampaignTemplates(orgId);
  if (templates.isPending) return <SkeletonRows rows={6} />;
  if (templates.error) return <ErrorState error={templates.error} onRetry={() => templates.refetch()} />;
  if (templates.data.length === 0) return <NoTemplates orgId={orgId} />;
  return <FormBody orgId={orgId} campaign={campaign} templates={templates.data} onSaved={onSaved} onCancel={onCancel} />;
}

/**
 * No approved template: say what to do first. Without a connected number there can be no template, so
 * people who may connect it get the way there (UX-AUD-078).
 */
function NoTemplates({ orgId }: { orgId: string }) {
  const t = useTranslations("campaigns.form");
  const canConfigure = useCapabilities().has("whatsapp.configure");
  const config = useWhatsAppConfig(orgId, canConfigure);
  const health = config.data ? whatsAppHealth(config.data) : null;
  const noNumber = health === "not_connected" || health === "inactive";
  return (
    <Alert
      tone="warning"
      title={noNumber ? t("noNumber.title") : t("noTemplates.title")}
      action={
        noNumber ? (
          <Link href={`/w/${orgId}/settings/whatsapp`} className={buttonClasses("secondary", "sm")}>
            {t("noNumber.action")}
          </Link>
        ) : undefined
      }
    >
      {noNumber ? t("noNumber.body") : t("noTemplates.body")}
    </Alert>
  );
}

const toNumber = (v: string) => (v.trim() === "" ? null : Number(v));

function FormBody({ orgId, campaign, templates, onSaved, onCancel }: FormProps & { templates: CampaignTemplate[] }) {
  const t = useTranslations("campaigns.form");
  const tc = useTranslations("campaigns");
  const locale = useLocale();
  const say = useCampaignError();
  const toast = useToast();
  const save = useSaveCampaign(orgId, campaign?.id);
  const currency = useOrgCurrency(orgId);

  const names = [...new Set(templates.map((x) => x.name))];
  const languagesOf = (n: string) => templates.filter((x) => x.name === n).map((x) => x.language);
  const savedKnown = !!campaign?.meta_template_name && names.includes(campaign.meta_template_name);

  const [name, setName] = useState(campaign?.name ?? "");
  const [template, setTemplate] = useState(savedKnown ? campaign!.meta_template_name! : "");
  const [language, setLanguage] = useState(savedKnown ? (campaign!.meta_template_language ?? "") : "");
  const [values, setValues] = useState<string[]>(savedKnown ? valuesFrom(campaign!.meta_template_components) : []);
  const [audience, setAudience] = useState<string>(campaign?.audience_filter ?? "all");
  const [area, setArea] = useState(campaign?.area_interest ?? "");
  const [budgetMin, setBudgetMin] = useState(campaign?.budget_min?.toString() ?? "");
  const [budgetMax, setBudgetMax] = useState(campaign?.budget_max?.toString() ?? "");
  const [tier, setTier] = useState(String(campaign?.messaging_tier ?? 1));
  const [submitted, setSubmitted] = useState(false);

  const detail = template
    ? (templates.find((x) => x.name === template && x.language === language) ?? templates.find((x) => x.name === template)!)
    : null;
  const count = detail ? valueCount(detail) : 0;
  const shown = Array.from({ length: count }, (_, i) => values[i] ?? "");
  const blocked = detail ? unsupported(detail) : false;
  const languageName = (code: string) => {
    try {
      const n = new Intl.DisplayNames([locale], { type: "language" }).of(code.replace("_", "-"));
      return n && n !== code ? `${n} (${code})` : code;
    } catch {
      return code;
    }
  };

  const min = toNumber(budgetMin);
  const max = toNumber(budgetMax);
  const errors = {
    name: !name.trim() ? t("errors.name") : undefined,
    template: !detail ? t("errors.template") : undefined,
    values: shown.some((v) => !v.trim()) ? t("errors.values") : undefined,
    budget:
      (min !== null && (!Number.isInteger(min) || min < 0)) || (max !== null && (!Number.isInteger(max) || max < 0))
        ? t("errors.budgetNumber")
        : min !== null && max !== null && min > max
          ? t("errors.budgetOrder")
          : undefined,
  };
  const valid = !blocked && !Object.values(errors).some(Boolean);
  const show = (e: string | undefined) => (submitted ? e : undefined);

  function submit() {
    setSubmitted(true);
    if (!valid || !detail || save.isPending) return;
    save.mutate(
      {
        name: name.trim(),
        audience_filter: audience as Campaign["audience_filter"],
        message_template: "",
        meta_template_name: detail.name,
        meta_template_language: detail.language,
        meta_template_components: toComponents(shown),
        messaging_tier: Number(tier),
        budget_min: min,
        budget_max: max,
        area_interest: area.trim() || null,
      },
      {
        onSuccess: (c) => {
          toast({ tone: "success", title: campaign ? t("updated") : t("created") });
          onSaved(c);
        },
      },
    );
  }

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Field label={t("name")} required error={show(errors.name)}>
        <Input dir="auto" maxLength={NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} invalid={!!show(errors.name)} placeholder={t("namePlaceholder")} />
      </Field>

      <fieldset className="space-y-4">
        <legend className="text-base font-semibold text-default">{t("messageTitle")}</legend>
        {campaign && !campaign.meta_template_name && <Alert tone="info" title={t("wasFreeText")} />}
        {campaign?.meta_template_name && !savedKnown && <Alert tone="warning" title={t("templateGone", { name: campaign.meta_template_name })} />}
        <Field label={t("template")} required error={show(errors.template)} helper={t("templateHelper")}>
          <Select
            value={template || undefined}
            placeholder={t("templatePlaceholder")}
            invalid={!!show(errors.template)}
            onValueChange={(n) => {
              setTemplate(n);
              setLanguage(languagesOf(n)[0]!);
              setValues([]);
            }}
            options={names.map((n) => ({ value: n, label: n.replace(/_/g, " ") }))}
          />
        </Field>
        {template && languagesOf(template).length > 1 && (
          <Field label={t("language")}>
            <Select value={detail!.language} onValueChange={(l) => (setLanguage(l), setValues([]))} options={languagesOf(template).map((l) => ({ value: l, label: languageName(l) }))} />
          </Field>
        )}
        {detail &&
          (blocked ? (
            <Alert tone="warning" title={t("unsupported")} />
          ) : (
            <>
              {shown.map((v, i) => (
                <Field key={i} label={t("value", { n: i + 1 })} required error={show(!v.trim() ? errors.values : undefined)}>
                  <Input dir="auto" maxLength={VALUE_MAX} value={v} invalid={!!show(!v.trim() ? errors.values : undefined)} onChange={(e) => setValues(shown.map((x, j) => (j === i ? e.target.value : x)))} />
                </Field>
              ))}
              {count > 0 && <p className="text-xs text-muted">{t("sameForAll")}</p>}
              <div>
                <p className="text-sm font-medium text-default">
                  {t("preview")}
                  <span className="font-normal text-muted"> · {languageName(detail.language)}</span>
                </p>
                <p className="mt-1.5 whitespace-pre-line break-words rounded-control bg-subtle px-3 py-2 text-sm text-default" dir="auto">
                  {fillBody(detail, shown)}
                </p>
              </div>
            </>
          ))}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-base font-semibold text-default">{t("audienceTitle")}</legend>
        <Field label={t("audience")}>
          <Select value={audience} onValueChange={setAudience} options={AUDIENCES.map((a) => ({ value: a, label: tc(`audience.${a}`) }))} />
        </Field>
        <Field label={t("area")} helper={t("areaHelper")}>
          <Input dir="auto" maxLength={AREA_MAX} value={area} onChange={(e) => setArea(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("budgetMin", { currency })} helper={t("budgetMinHelper")} error={show(errors.budget)}>
            <Input type="number" inputMode="numeric" min={0} step={1} dir="ltr" value={budgetMin} invalid={!!show(errors.budget)} onChange={(e) => setBudgetMin(e.target.value)} />
          </Field>
          <Field label={t("budgetMax", { currency })} helper={t("budgetMaxHelper")}>
            <Input type="number" inputMode="numeric" min={0} step={1} dir="ltr" value={budgetMax} invalid={!!show(errors.budget)} onChange={(e) => setBudgetMax(e.target.value)} />
          </Field>
        </div>
        <Alert tone="info" title={t("consentTitle")}>
          {t("consent")}
        </Alert>
      </fieldset>

      <Field label={t("tier")} helper={t("tierHelper")}>
        <Select value={tier} onValueChange={setTier} options={TIERS.map((n) => ({ value: String(n), label: t(`tiers.${n}`) }))} />
      </Field>

      <div aria-live="polite">
        {save.error && (
          <Alert tone="danger" title={t("saveFailed")}>
            {say(save.error)}
          </Alert>
        )}
      </div>
      <div className="flex justify-end gap-2 border-t border-default pt-4">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={save.isPending}>
            {t("cancel")}
          </Button>
        )}
        <Button type="submit" loading={save.isPending}>
          {campaign ? t("saveChanges") : t("saveDraft")}
        </Button>
      </div>
    </form>
  );
}

/* ── SCR-ORG-098 Campaign detail ─────────────────────────────────────────── */

export function CampaignDetailPage({ orgId, id }: { orgId: string; id: string }) {
  const t = useTranslations("campaigns");
  const q = useCampaign(orgId, id);
  return (
    <Layout>
      <Header title={q.data?.name ?? t("detailTitle")} back={{ href: `/w/${orgId}/campaigns`, label: t("back") }} />
      <Gate>
        {q.isPending ? (
          <SkeletonRows rows={6} />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} variant="page" />
        ) : (
          <CampaignDetail orgId={orgId} campaign={q.data} />
        )}
      </Gate>
    </Layout>
  );
}

type Confirming = Exclude<CampaignAction, "schedule"> | null;

function CampaignDetail({ orgId, campaign: c }: { orgId: string; campaign: Campaign }) {
  const t = useTranslations("campaigns");
  const locale = useLocale() as AppLocale;
  const timeZone = useTimeZone();
  const router = useRouter();
  const toast = useToast();
  const say = useCampaignError();
  const audienceText = useAudienceText(orgId);
  const messageLabel = useMessageLabel();
  const canConfigureWhatsApp = useCapabilities().has("whatsapp.configure");
  const act = useCampaignAction(orgId, c.id);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState<Confirming>(null);
  const [scheduling, setScheduling] = useState(false);
  const [problem, setProblem] = useState<unknown>(null);
  const can = allowed(c.status);
  const when = (iso: string) => formatDateTime(iso, { locale, timeZone, withZone: true });

  /** Runs an action; a refusal is shown on the page (the dialog closes), not as a dialog error. */
  async function run(action: CampaignAction, scheduledAt?: string) {
    setProblem(null);
    try {
      await act.mutateAsync({ action, scheduledAt });
    } catch (e) {
      setProblem(e);
      return false;
    }
    if (action === "delete") {
      toast({ tone: "success", title: t("deleted") });
      router.replace(`/w/${orgId}/campaigns`);
    } else toast({ tone: "success", title: t(`done.${action}`) });
    return true;
  }

  if (editing)
    return (
      <Card>
        <CardHeader level={2} title={t("editTitle")} />
        <div className="px-4 pb-4">
          <CampaignForm orgId={orgId} campaign={c} onSaved={() => setEditing(false)} onCancel={() => setEditing(false)} />
        </div>
      </Card>
    );

  const notConfigured = problem != null && toApiError(problem).code === "whatsapp.not_configured";

  return (
    <div className="space-y-4">
      <div aria-live="polite">
        {problem != null && (
          <Alert tone="danger" title={t("actionFailed")}>
            {say(problem)}
            {notConfigured && canConfigureWhatsApp && (
              <>
                {" "}
                <Link href={`/w/${orgId}/settings/whatsapp`} className="font-medium underline underline-offset-2">
                  {t("connectWhatsApp")}
                </Link>
              </>
            )}
          </Alert>
        )}
      </div>

      <Card>
        <CardHeader level={2} title={t("summary")} actions={<StatusChip status={c.status} />} />
        <dl className="grid gap-x-6 gap-y-3 px-4 pb-4 text-sm sm:grid-cols-2">
          <Row label={t("cols.message")}>
            <bdi>{messageLabel(c)}</bdi>
          </Row>
          <Row label={t("cols.audience")}>{audienceText(c)}</Row>
          {c.status === "scheduled" && c.scheduled_at && <Row label={t("scheduledAt")}>{when(c.scheduled_at)}</Row>}
          {c.sent_at && <Row label={t("sentAt")}>{when(c.sent_at)}</Row>}
          <Row label={t("cols.created")}>
            {when(c.created_at)}
            {c.created_by_name && (
              <>
                {" · "}
                <bdi>{c.created_by_name}</bdi>
              </>
            )}
          </Row>
        </dl>
        {!c.meta_template_name && c.message_template && (
          <p className="mx-4 mb-4 whitespace-pre-line break-words rounded-control bg-subtle px-3 py-2 text-sm text-default" dir="auto">
            {c.message_template}
          </p>
        )}
        {(can.send || can.schedule || can.edit || can.cancel || can.delete) && (
          <div className="flex flex-wrap gap-2 border-t border-default px-4 py-3">
            {can.send && (
              <Button icon={<Send aria-hidden className="size-4" />} onClick={() => setConfirming("send")}>
                {t("actions.send")}
              </Button>
            )}
            {can.schedule && (
              <Button variant="secondary" icon={<CalendarClock aria-hidden className="size-4" />} onClick={() => setScheduling(true)}>
                {t("actions.schedule")}
              </Button>
            )}
            {can.edit && (
              <Button variant="secondary" icon={<Pencil aria-hidden className="size-4" />} onClick={() => setEditing(true)}>
                {t("actions.edit")}
              </Button>
            )}
            {can.cancel && (
              <Button variant="secondary" icon={<XCircle aria-hidden className="size-4" />} onClick={() => setConfirming("cancel")}>
                {t("actions.cancel")}
              </Button>
            )}
            {can.delete && (
              <Button variant="danger" className="ms-auto" icon={<Trash2 aria-hidden className="size-4" />} onClick={() => setConfirming("delete")}>
                {t("actions.delete")}
              </Button>
            )}
          </div>
        )}
      </Card>

      {c.status !== "draft" && c.status !== "scheduled" && c.status !== "cancelled" && <Delivery orgId={orgId} campaign={c} />}

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(o) => !o && setConfirming(null)}
        title={confirming ? t(`confirm.${confirming}.title`) : ""}
        description={confirming ? t(`confirm.${confirming}.body`, { name: c.name }) : ""}
        confirmLabel={confirming ? t(`confirm.${confirming}.ok`) : ""}
        destructive={confirming === "delete"}
        onConfirm={() => run(confirming!)}
      />
      <ScheduleDialog open={scheduling} onOpenChange={setScheduling} name={c.name} onSchedule={(iso) => run("schedule", iso)} />
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-default">{children}</dd>
    </div>
  );
}

/** Delivery counts; read again every few seconds while the campaign is sending. */
function Delivery({ orgId, campaign: c }: { orgId: string; campaign: Campaign }) {
  const t = useTranslations("campaigns.delivery");
  const locale = useLocale() as AppLocale;
  const sending = c.status === "sending";
  const q = useProgress(orgId, c.id, sending);
  const n = (v: number) => formatNumber(v, { locale });
  return (
    <Card>
      <CardHeader level={2} title={t("title")} description={sending ? t("sending") : undefined} />
      <div className="space-y-3 px-4 pb-4">
        {q.isPending ? (
          <SkeletonRows rows={2} />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : q.data.total === 0 ? (
          <p className="text-sm text-muted">{sending ? t("preparing") : t("none")}</p>
        ) : (
          <>
            <div
              role="progressbar"
              aria-label={t("title")}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(q.data.pct_complete)}
              aria-valuetext={t("percent", { pct: n(Math.round(q.data.pct_complete)) })}
              className="h-2 overflow-hidden rounded-full bg-muted"
            >
              <div className="h-full rounded-full bg-brand-solid" style={{ width: `${Math.min(100, q.data.pct_complete)}%` }} />
            </div>
            <ul className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              {(["total", "sent", "failed", "pending"] as const).map((k) => (
                <li key={k}>
                  <p className="text-xs text-muted">{t(k)}</p>
                  <p className={cn("text-lg font-semibold tabular-nums", k === "failed" && q.data[k] > 0 ? "text-danger-fg" : "text-default")}>{n(q.data[k])}</p>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted">{t("skippedNote")}</p>
          </>
        )}
      </div>
    </Card>
  );
}

function ScheduleDialog({ open, onOpenChange, name, onSchedule }: { open: boolean; onOpenChange: (o: boolean) => void; name: string; onSchedule: (iso: string) => Promise<boolean> }) {
  const t = useTranslations("campaigns.scheduleDialog");
  const locale = useLocale() as AppLocale;
  const timeZone = useTimeZone();
  const [wall, setWall] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [min] = useState(() => isoToWall(new Date(Date.now() + 60_000), timeZone));

  async function submit() {
    const iso = wallToIso(wall, timeZone);
    if (!iso) return setError(t("errors.required"));
    if (new Date(iso).getTime() <= Date.now()) return setError(t("errors.past"));
    setBusy(true);
    const ok = await onSchedule(iso);
    setBusy(false);
    if (ok) {
      setWall("");
      onOpenChange(false);
    } else onOpenChange(false); // the page shows why
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && (setError(null), onOpenChange(o))}>
      <DialogContent
        size="sm"
        title={t("title")}
        description={t("body", { name })}
        footer={
          <>
            <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>
              {t("cancel")}
            </Button>
            <Button onClick={submit} loading={busy}>
              {t("ok")}
            </Button>
          </>
        }
      >
        <Field label={t("when")} required helper={timeZone ? t("zone", { zone: formatZoneName(timeZone, locale) }) : t("localZone")} error={error ?? undefined}>
          <Input type="datetime-local" min={min} value={wall} invalid={!!error} onChange={(e) => (setWall(e.target.value), setError(null))} />
        </Field>
      </DialogContent>
    </Dialog>
  );
}
