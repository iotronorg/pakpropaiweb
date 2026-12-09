"use client";

/**
 * FE-ADMIN-007 system and audit pages: SCR-ADM-035 platform configuration and feature flags (`admin.system`),
 * SCR-ADM-036 circuits and queue isolation (`admin.system`), SCR-ADM-038 API security events with the chain
 * check and SCR-ADM-039 the unified audit trail with its chain check (`admin.audit`). Replace the legacy
 * `/admin/setup` and `/admin/sla` pages (now redirects).
 *
 * Secrets never come back from the backend (only "set" / "not set"); typing one replaces it, leaving it empty
 * keeps it. Values are what the platform uses; keys the server's environment sets read only, and a value
 * that comes from the environment says so (FBG-124). Frozen modules (MVP_SCOPE §4.2) are turned on only after
 * confirming, and the backend refuses unless the deploy allows them (FBG-119). Config changes and circuit
 * resets are audited (FBG-120). Personal details on audit events open on request, one event at a time.
 */
import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Choice";
import { DataTable } from "@/components/ui/DataTable";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { ownMessage, toApiError } from "@/lib/api/errors";
import { formatDateTime, formatNumber, formatRelative, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { OrgPicker } from "./OrgPicker";
import { Pager } from "./Pager";
import {
  AUDIT_CATEGORIES,
  AUDIT_PAGE,
  EVENT_TYPES,
  FROZEN_REFUSED,
  SECRET_SET,
  SECURITY_PAGE,
  circuitRows,
  configChanges,
  isAmount,
  isIp,
  isOn,
  readAuditFilters,
  readLogFilters,
  LOG_ACTIONS,
  LOG_PAGE,
  useSystemLog,
  type AuditLogEntry,
  readSecurityFilters,
  show,
  useAuditChainCheck,
  useAuditEvents,
  useConfig,
  useResetCircuit,
  useSaveConfig,
  useSecurityChainCheck,
  useSecurityEvents,
  useSla,
  type ApiSecurityEvent,
  type AuditEvent,
  type Circuit,
  type ConfigField,
  type ConfigGroup,
  type PlatformConfig,
} from "./system-api";

/* ── Shared ───────────────────────────────────────────────────────────────── */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

function Code({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <span dir="ltr" title={title} className="break-all font-mono text-xs">
      {children}
    </span>
  );
}

function useErrorText() {
  const tu = useTranslations("ui");
  return (e: unknown) => ownMessage(e) ?? tu(`error.message.${toApiError(e).kind}`);
}

function useWhen() {
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  return {
    locale,
    full: (iso: string) => formatDateTime(iso, { locale, timeZone }),
    rel: (iso: string) => formatRelative(iso, { locale, timeZone }),
    time: (iso: string) => (
      <time dateTime={iso} title={formatDateTime(iso, { locale, timeZone })} className="text-sm text-muted">
        {formatRelative(iso, { locale, timeZone })}
      </time>
    ),
  };
}

/** Replace some address parameters (dropping empty ones); any change but the page goes back to page 1. */
function useSetParams() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  return (next: Record<string, string | null>) => {
    const q = new URLSearchParams(search.toString());
    if (!("page" in next)) q.delete("page");
    for (const [k, v] of Object.entries(next)) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    const s = q.toString();
    router.replace(`${pathname}${s ? `?${s}` : ""}`);
  };
}

/** An organization id, linked when the reader can open organizations. */
function OrgId({ id }: { id: string | null | undefined }) {
  const can = useCan("admin.orgs.read");
  if (!id) return <span className="text-subtle">—</span>;
  const code = <Code title={id}>{id.slice(0, 8)}…</Code>;
  return can && UUID.test(id) ? (
    <Link href={`/admin/organizations/${encodeURIComponent(id)}`} className="hover:underline">
      {code}
    </Link>
  ) : (
    code
  );
}

/* ── SCR-ADM-035 Configuration and flags ──────────────────────────────────── */

const PLAN_KEY = /^(stripe|billing)_price_(basic|professional|enterprise)(?:_([a-z]{3}))?$/;

function useFieldLabel() {
  const t = useTranslations("admin.system.config");
  return (key: string) => {
    const m = PLAN_KEY.exec(key);
    if (m) {
      const plan = t(`plan.${m[2]}` as "plan.basic");
      if (m[1] === "stripe") return m[3] ? t("label.stripePrice", { plan, currency: m[3].toUpperCase() }) : t("label.stripePriceDefault", { plan });
      return t("label.billingPrice", { plan, currency: (m[3] ?? "").toUpperCase() });
    }
    return t.has(`field.${key}`) ? t(`field.${key}` as "field.base_url") : key;
  };
}

export function ConfigPage() {
  const t = useTranslations("admin.system.config");
  const config = useConfig();
  const label = useFieldLabel();
  if (config.isPending) return <Skeleton className="mx-auto h-96 max-w-4xl" />;
  if (config.isError)
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <Header title={t("title")} subtitle={t("subtitle")} />
        <ErrorState error={config.error} onRetry={() => void config.refetch()} />
      </div>
    );
  const c = config.data;
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")} />
      {!c.setupComplete && <Alert tone="warning" title={t("missingTitle")}>
          {t("missing", { keys: c.missingRequired.map(label).join(", ") })}
        </Alert>}
      <nav aria-label={t("sections")} className="flex flex-wrap gap-2">
        {c.groups.map((g) => (
          <a key={g.id} href={`#cfg-${g.id}`} className="rounded-full border border-default px-3 py-1 text-sm text-default hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            {t(`group.${g.id}.title`)}
          </a>
        ))}
      </nav>
      {c.groups.map((g) => (
        <ConfigSection key={g.id} group={g} config={c} />
      ))}
      <p className="text-xs text-subtle">{t("audited")}</p>
    </div>
  );
}

function ConfigSection({ group, config }: { group: ConfigGroup; config: PlatformConfig }) {
  const { values, readOnly, sources } = config;
  const t = useTranslations("admin.system.config");
  const label = useFieldLabel();
  const errorText = useErrorText();
  const save = useSaveConfig();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [invalid, setInvalid] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [unfreezing, setUnfreezing] = useState<string[] | null>(null);
  const changes = configChanges(group.fields, values, draft, readOnly);
  const changed = Object.keys(changes).length;
  const value = (k: string) => draft[k] ?? values[k] ?? "";
  const set = (k: string, v: string) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setInvalid((x) => x.filter((y) => y !== k));
    setNotice(null);
  };

  async function send() {
    setFailure(null);
    try {
      await save.mutateAsync(changes);
      setDraft({});
      setNotice(t("saved", { count: changed }));
    } catch (e) {
      setFailure(toApiError(e).code === FROZEN_REFUSED ? t("frozenRefused") : errorText(e));
      throw e;
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!changed) return;
    const bad = group.fields.filter((f) => f.kind === "number" && f.key in changes && !isAmount(changes[f.key])).map((f) => f.key);
    if (bad.length) return setInvalid(bad);
    const thawed = group.fields.filter((f) => f.frozen && changes[f.key] === "true").map((f) => f.key);
    if (thawed.length) return setUnfreezing(thawed);
    void send().catch(() => {});
  }

  return (
    <Card id={`cfg-${group.id}`} className="scroll-mt-20 p-4">
      <form onSubmit={submit} noValidate className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-default">{t(`group.${group.id}.title`)}</h2>
          <p className="mt-1 text-sm text-muted">{t(`group.${group.id}.help`)}</p>
        </div>
        <div className={group.id === "flags" ? "divide-y divide-default" : "grid gap-3 md:grid-cols-2"}>
          {group.fields.map((f) => (
            <ConfigInput
              key={f.key}
              field={f}
              label={label(f.key)}
              value={value(f.key)}
              stored={values[f.key] ?? ""}
              readOnly={readOnly.includes(f.key)}
              fromEnv={sources[f.key] === "env"}
              invalid={invalid.includes(f.key)}
              onChange={(v) => set(f.key, v)}
            />
          ))}
        </div>
        {failure && <Alert tone="danger" title={failure} />}
        {notice && (
          <p role="status" className="text-sm text-success-fg">
            {notice}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={!changed} loading={save.isPending}>
            {changed ? t("save", { count: changed }) : t("noChanges")}
          </Button>
          {changed > 0 && (
            <Button type="button" variant="secondary" onClick={() => (setDraft({}), setInvalid([]))}>
              {t("discard")}
            </Button>
          )}
        </div>
      </form>
      <ConfirmDialog
        open={unfreezing !== null}
        onOpenChange={(o) => !o && setUnfreezing(null)}
        title={t("unfreezeTitle", { count: unfreezing?.length ?? 0 })}
        description={t("unfreezeBody", { names: (unfreezing ?? []).map(label).join(", ") })}
        confirmLabel={t("unfreeze")}
        destructive
        onConfirm={async () => {
          // A refusal is shown under the section (frozen modules need the deploy's permission, FBG-119).
          await send().catch(() => {});
          setUnfreezing(null);
        }}
      />
    </Card>
  );
}

type ConfigInputProps = { field: ConfigField; label: string; value: string; stored: string; readOnly: boolean; fromEnv: boolean; invalid: boolean; onChange: (v: string) => void };

function ConfigInput({ field, label, value, stored, readOnly, fromEnv, invalid, onChange }: ConfigInputProps) {
  const t = useTranslations("admin.system.config");
  const own = t.has(`help.${field.key}`) ? t(`help.${field.key}` as "help.base_url") : undefined;
  const help = fromEnv && !readOnly ? [own, t("fromEnv")].filter(Boolean).join(" ") : own;
  if (readOnly) {
    const shown = field.kind === "choice" && t.has(`choice.${stored}`) ? t(`choice.${stored}` as "choice.manual") : stored;
    return (
      <Field label={label} helper={[own, t("readOnlyHelp")].filter(Boolean).join(" ")}>
        <div className="space-y-1.5">
          <StatusBadge tone="neutral" label={t("readOnly")} />
          <Input dir={field.kind === "choice" ? "auto" : "ltr"} readOnly value={shown} />
        </div>
      </Field>
    );
  }
  if (field.kind === "flag")
    return (
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Switch label={label} description={help} checked={isOn(value)} onCheckedChange={(on) => onChange(on ? "true" : "false")} className="min-w-0 flex-1" />
        {field.frozen && <StatusBadge tone="danger" label={t("frozen")} />}
        {field.review && <StatusBadge tone="warning" label={t("review")} />}
      </div>
    );
  if (field.kind === "choice")
    return (
      <Field label={label} helper={help}>
        <Select value={value || field.choices![0]} onValueChange={onChange} options={field.choices!.map((c) => ({ value: c, label: t.has(`choice.${c}`) ? t(`choice.${c}` as "choice.manual") : c }))} />
      </Field>
    );
  if (field.kind === "secret") {
    const set = stored === SECRET_SET;
    return (
      <Field label={label} helper={set ? t("secretKeep") : t("secretEmpty")}>
        <div className="space-y-1.5">
          <StatusBadge tone={set ? "success" : "neutral"} label={set ? t("secretSet") : t("secretNotSet")} />
          <Input type="password" dir="ltr" autoComplete="new-password" spellCheck={false} value={value === SECRET_SET ? "" : value} onChange={(e) => onChange(e.target.value)} />
        </div>
      </Field>
    );
  }
  return (
    <Field label={label} helper={help} error={invalid ? t("amountInvalid") : undefined}>
      <Input dir="ltr" inputMode={field.kind === "number" ? "numeric" : undefined} autoComplete="off" spellCheck={false} maxLength={500} value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

/* ── SCR-ADM-036 Circuits ─────────────────────────────────────────────────── */

const CIRCUIT_TONE: Record<string, Tone> = { CLOSED: "success", HALF_OPEN: "warning", OPEN: "danger" };

export function SlaPage() {
  const t = useTranslations("admin.system.sla");
  const when = useWhen();
  const errorText = useErrorText();
  const q = useSla();
  const reset = useResetCircuit();
  const [resetting, setResetting] = useState<Circuit | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const service = (s: string) => (t.has(`service.${s}`) ? t(`service.${s}` as "service.llm_provider") : s);
  const state = (s: string) => (t.has(`state.${s}`) ? t(`state.${s}` as "state.OPEN") : s);
  const rows = q.data ? circuitRows(q.data) : [];
  const open = rows.filter((r) => r.state === "OPEN").length;
  const isolated = (q.data?.queue_isolation.isolated_orgs as string[] | undefined) ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")}>
        {q.data && <p className="text-xs text-muted">{t("asOf", { time: when.full(q.data.as_of) })}</p>}
      </Header>
      {q.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <Alert tone={open ? "danger" : "success"} title={open ? t("someOpen", { count: open }) : t("allClosed")} />
          {notice && (
            <p role="status" className="text-sm text-default">
              {notice}
            </p>
          )}
          <section aria-labelledby="circuits" className="space-y-3">
            <h2 id="circuits" className="text-lg font-semibold text-default">
              {t("circuits")}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((r) => (
                <li key={r.service}>
                  <Card className="flex h-full flex-col gap-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-medium text-default">{service(r.service)}</h3>
                      <StatusBadge tone={CIRCUIT_TONE[r.state] ?? "neutral"} label={state(r.state)} />
                    </div>
                    <p className="text-sm text-muted">{t(`explain.${r.state === "OPEN" ? "open" : r.state === "HALF_OPEN" ? "half" : "closed"}`)}</p>
                    {r.errorRate !== null && r.state !== "CLOSED" && (
                      <p className="text-sm text-default">{t("errorRate", { rate: new Intl.NumberFormat(when.locale, { style: "percent", maximumFractionDigits: 1 }).format(Math.min(1, Math.max(0, r.errorRate))) })}</p>
                    )}
                    {r.since && <p className="text-xs text-muted">{t("since", { time: when.full(r.since) })}</p>}
                    {r.state !== "CLOSED" && (
                      <Button size="sm" variant="secondary" className="mt-auto self-start" onClick={() => setResetting(r)}>
                        {t("reset")}
                      </Button>
                    )}
                  </Card>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="isolation" className="space-y-2">
            <h2 id="isolation" className="text-lg font-semibold text-default">
              {t("isolation")}
            </h2>
            <p className="text-sm text-muted">{t("isolationHelp")}</p>
            {isolated.length === 0 ? (
              <p className="text-sm text-default">{t("noneIsolated")}</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {isolated.map((id) => (
                  <li key={id} className="rounded-full border border-default px-3 py-1">
                    <OrgId id={id} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
      <ConfirmDialog
        open={resetting !== null}
        onOpenChange={(o) => !o && setResetting(null)}
        title={t("resetTitle", { name: resetting ? service(resetting.service) : "" })}
        description={t("resetBody")}
        confirmLabel={t("reset")}
        onConfirm={async () => {
          if (!resetting) return;
          try {
            const r = await reset.mutateAsync(resetting.service);
            setNotice(t("resetDone", { name: service(r.service), state: state(r.state) }));
          } catch (e) {
            if (toApiError(e).status === 404) setNotice(errorText(e));
            else throw e;
          }
          setResetting(null);
        }}
      />
    </div>
  );
}

/* ── SCR-ADM-038 Security events ──────────────────────────────────────────── */

const SEVERITY_TONE: Record<number, Tone> = { 1: "neutral", 2: "info", 3: "warning", 4: "danger" };
const CHAIN_LIMITS = [1000, 5000, 10000] as const;

export function SecurityEventsPage() {
  const t = useTranslations("admin.system.security");
  const when = useWhen();
  const search = useSearchParams();
  const setParams = useSetParams();
  const filters = readSecurityFilters(search);
  const list = useSecurityEvents(filters);
  const [ip, setIp] = useState(filters.ip);
  const [ipError, setIpError] = useState(false);
  const type = (k: string) => (t.has(`type.${k}`) ? t(`type.${k}` as "type.auth_failure") : k);
  const severity = (e: ApiSecurityEvent) => <StatusBadge tone={SEVERITY_TONE[e.severity] ?? "neutral"} label={t.has(`severity.${e.severity}`) ? t(`severity.${e.severity}` as "severity.1") : e.severity_display} />;
  const pages = list.data ? Math.max(1, Math.ceil(list.data.count / SECURITY_PAGE)) : 1;

  const columns = useMemo<ColumnDef<ApiSecurityEvent>[]>(
    () => [
      { id: "severity", header: t("col.severity"), enableSorting: false, cell: ({ row }) => severity(row.original) },
      {
        id: "type",
        header: t("col.type"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-default">
            {type(row.original.event_type)}
            {row.original.threat_detail && <span className="block max-w-xs truncate text-xs text-muted" title={row.original.threat_detail} dir="auto">{row.original.threat_detail}</span>}
          </span>
        ),
      },
      {
        id: "request",
        header: t("col.request"),
        enableSorting: false,
        cell: ({ row }) => (
          <Code>
            {row.original.http_method} {row.original.endpoint || "—"}
          </Code>
        ),
      },
      { id: "ip", header: t("col.ip"), enableSorting: false, cell: ({ row }) => (row.original.ip_address ? <Code>{row.original.ip_address}</Code> : <span className="text-subtle">—</span>) },
      { id: "org", header: t("col.org"), enableSorting: false, cell: ({ row }) => <OrgId id={row.original.organization_id} /> },
      { id: "when", header: t("col.when"), enableSorting: false, cell: ({ row }) => when.time(row.original.created_at) },
    ],
    // type, severity and when only read the values listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, when.locale],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")} />
      <SecurityChainCheck />
      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label={t("typeFilter")}>
          <Select value={filters.type || "all"} onValueChange={(v) => setParams({ type: v === "all" ? null : v })} options={[{ value: "all", label: t("all") }, ...EVENT_TYPES.map((k) => ({ value: k, label: type(k) }))]} />
        </Field>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (ip.trim() && !isIp(ip)) return setIpError(true);
            setParams({ ip: ip.trim() || null });
          }}
        >
          <Field label={t("ip")} helper={t("ipHelp")} error={ipError ? t("ipInvalid") : undefined}>
            <Input dir="ltr" maxLength={45} value={ip} onChange={(e) => (setIp(e.target.value), setIpError(false))} />
          </Field>
        </form>
        <OrgPicker value={filters.org} label={t("organization")} onChange={(id) => setParams({ org: UUID.test(id) ? id : null })} />
      </Card>
      {list.data && <p className="text-sm text-muted">{t("count", { count: list.data.count, shown: formatNumber(list.data.count, { locale: when.locale }) })}</p>}
      <DataTable
        caption={t("title")}
        data={list.data?.results ?? []}
        columns={columns}
        getRowId={(e) => e.id}
        loading={list.isPending}
        error={list.error}
        onRetry={() => void list.refetch()}
        empty={<EmptyState title={t("empty")} />}
        renderCard={(e) => (
          <div className="space-y-1">
            <div className="flex items-start justify-between gap-2">
              <span className="font-medium text-default">{type(e.event_type)}</span>
              {severity(e)}
            </div>
            <p>
              <Code>
                {e.http_method} {e.endpoint}
              </Code>
            </p>
            <p className="flex flex-wrap gap-2 text-xs text-muted">
              {e.ip_address && <Code>{e.ip_address}</Code>} {when.rel(e.created_at)}
            </p>
          </div>
        )}
      />
      <Pager page={filters.page} pages={pages} onPage={(p) => setParams({ page: p > 1 ? String(p) : null })} />
    </div>
  );
}

function SecurityChainCheck() {
  const t = useTranslations("admin.system.security.chain");
  const errorText = useErrorText();
  const locale = useLocale() as AppLocale;
  const check = useSecurityChainCheck();
  const [limit, setLimit] = useState<string>("1000");
  return (
    <Card className="space-y-3 p-4">
      <div>
        <h2 className="text-base font-semibold text-default">{t("title")}</h2>
        <p className="mt-1 text-sm text-muted">{t("help")}</p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t("limit")} className="w-48">
          <Select value={limit} onValueChange={setLimit} options={CHAIN_LIMITS.map((n) => ({ value: String(n), label: formatNumber(n, { locale }) }))} />
        </Field>
        <Button variant="secondary" loading={check.isPending} onClick={() => check.mutate(Number(limit))}>
          {t("run")}
        </Button>
      </div>
      <div aria-live="polite">
        {check.isError && <Alert tone="danger" title={errorText(check.error)} />}
        {check.data && (
          <Alert tone={check.data.valid ? "success" : "danger"} title={check.data.valid ? t("valid") : t("broken")}>
            <span className="block">{t("checked", { count: check.data.records_checked, shown: formatNumber(check.data.records_checked, { locale }) })}</span>
            <span dir="ltr" className="block">
              {check.data.message}
            </span>
          </Alert>
        )}
      </div>
    </Card>
  );
}

/* ── SCR-ADM-039 Audit trail ──────────────────────────────────────────────── */

export function AuditEventsPage() {
  const t = useTranslations("admin.system.audit");
  const when = useWhen();
  const search = useSearchParams();
  const setParams = useSetParams();
  const filters = readAuditFilters(search);
  const list = useAuditEvents(filters);
  const [open, setOpen] = useState<AuditEvent | null>(null);
  const category = (c: string) => (t.has(`category.${c}`) ? t(`category.${c}` as "category.admin") : c);
  const pages = list.data ? Math.max(1, Math.ceil(list.data.count / AUDIT_PAGE)) : 1;
  const n = (v: number) => formatNumber(v, { locale: when.locale });
  const openButton = (e: AuditEvent) => (
    <Button size="sm" variant="secondary" onClick={() => setOpen(e)} aria-label={t("openNamed", { seq: n(e.seq) })}>
      {t("open")}
    </Button>
  );

  const columns = useMemo<ColumnDef<AuditEvent>[]>(
    () => [
      { id: "seq", header: t("col.seq"), enableSorting: false, meta: { align: "end" }, cell: ({ row }) => <span className="tabular-nums text-sm text-muted">{n(row.original.seq)}</span> },
      { id: "when", header: t("col.when"), enableSorting: false, cell: ({ row }) => when.time(row.original.at) },
      {
        id: "action",
        header: t("col.action"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="flex flex-col gap-0.5">
            <Code>{row.original.action}</Code>
            <span className="flex flex-wrap gap-1">
              <StatusBadge tone="neutral" label={category(row.original.category)} />
              {row.original.redacted && <StatusBadge tone="warning" label={t("redacted")} />}
            </span>
          </span>
        ),
      },
      { id: "actor", header: t("col.actor"), enableSorting: false, cell: ({ row }) => (row.original.actor_id ? <Code title={row.original.actor_id}>{row.original.actor_id.slice(0, 8)}…</Code> : <span className="text-sm text-muted">{t("system")}</span>) },
      {
        id: "target",
        header: t("col.target"),
        enableSorting: false,
        cell: ({ row }) => (row.original.target_type ? <Code title={row.original.target_id}>{`${row.original.target_type} · ${row.original.target_id.slice(0, 12)}`}</Code> : <span className="text-subtle">—</span>),
      },
      { id: "org", header: t("col.org"), enableSorting: false, cell: ({ row }) => <OrgId id={row.original.organization_id} /> },
      { id: "open", header: () => <span className="sr-only">{t("col.details")}</span>, enableSorting: false, cell: ({ row }) => openButton(row.original) },
    ],
    // The helpers only read the values listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, when.locale],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")} />
      <AuditChainCheck />
      <AuditFilterForm key={search.toString()} />
      {list.data && <p className="text-sm text-muted">{t("count", { count: list.data.count, shown: n(list.data.count) })}</p>}
      <DataTable
        caption={t("title")}
        data={list.data?.results ?? []}
        columns={columns}
        getRowId={(e) => String(e.seq)}
        loading={list.isPending}
        error={list.error}
        onRetry={() => void list.refetch()}
        empty={<EmptyState title={t("empty")} />}
        renderCard={(e) => (
          <div className="space-y-1">
            <div className="flex items-start justify-between gap-2">
              <Code>{e.action}</Code>
              {openButton(e)}
            </div>
            <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <StatusBadge tone="neutral" label={category(e.category)} /> #{n(e.seq)} · {when.rel(e.at)}
            </p>
          </div>
        )}
      />
      <Pager page={filters.page} pages={pages} onPage={(p) => setParams({ page: p > 1 ? String(p) : null })} />
      {open && <AuditEventDialog event={open} onClose={() => setOpen(null)} category={category(open.category)} />}
    </div>
  );
}

function AuditFilterForm() {
  const t = useTranslations("admin.system.audit");
  const search = useSearchParams();
  const setParams = useSetParams();
  const f = readAuditFilters(search);
  const [v, setV] = useState({ action: f.action, actor: f.actor, targetType: f.targetType, targetId: f.targetId, from: f.from, to: f.to });
  const category = (c: string) => (t.has(`category.${c}`) ? t(`category.${c}` as "category.admin") : c);
  const any = f.category || f.action || f.actor || f.org || f.targetType || f.targetId || f.from || f.to;
  return (
    <Card className="p-4">
      <form
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          setParams({ action: v.action.trim() || null, actor: v.actor.trim() || null, target_type: v.targetType.trim() || null, target_id: v.targetId.trim() || null, from: v.from || null, to: v.to || null });
        }}
      >
        <Field label={t("filter.category")}>
          <Select value={f.category || "all"} onValueChange={(x) => setParams({ category: x === "all" ? null : x })} options={[{ value: "all", label: t("filter.all") }, ...AUDIT_CATEGORIES.map((c) => ({ value: c, label: category(c) }))]} />
        </Field>
        <Field label={t("filter.from")}>
          <Input type="date" value={v.from} max={v.to || undefined} onChange={(e) => setV({ ...v, from: e.target.value })} />
        </Field>
        <Field label={t("filter.to")}>
          <Input type="date" value={v.to} min={v.from || undefined} onChange={(e) => setV({ ...v, to: e.target.value })} />
        </Field>
        <OrgPicker value={f.org} label={t("filter.organization")} onChange={(id) => setParams({ org: UUID.test(id) ? id : null })} />
        <Field label={t("filter.action")} helper={t("filter.actionHelp")}>
          <Input dir="ltr" maxLength={100} spellCheck={false} value={v.action} onChange={(e) => setV({ ...v, action: e.target.value })} />
        </Field>
        <Field label={t("filter.actor")} helper={t("filter.actorHelp")}>
          <Input dir="ltr" maxLength={100} spellCheck={false} value={v.actor} onChange={(e) => setV({ ...v, actor: e.target.value })} />
        </Field>
        <Field label={t("filter.targetType")}>
          <Input dir="ltr" maxLength={100} spellCheck={false} value={v.targetType} onChange={(e) => setV({ ...v, targetType: e.target.value })} />
        </Field>
        <Field label={t("filter.targetId")}>
          <Input dir="ltr" maxLength={100} spellCheck={false} value={v.targetId} onChange={(e) => setV({ ...v, targetId: e.target.value })} />
        </Field>
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
          <Button type="submit">{t("filter.apply")}</Button>
          {any && (
            <Button type="button" variant="secondary" onClick={() => setParams({ category: null, action: null, actor: null, org: null, target_type: null, target_id: null, from: null, to: null })}>
              {t("filter.clear")}
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}

function Pairs({ data, label }: { data: Record<string, unknown> | null; label: string }) {
  const entries = Object.entries(data ?? {});
  if (!entries.length) return null;
  return (
    <div className="space-y-1">
      <h3 className="text-sm font-semibold text-default">{label}</h3>
      <dl className="divide-y divide-default rounded-card border border-default">
        {entries.map(([k, v]) => (
          <div key={k} className="grid gap-1 px-3 py-1.5 sm:grid-cols-3">
            <dt>
              <Code>{k}</Code>
            </dt>
            <dd className="min-w-0 sm:col-span-2">
              <Code>{show(v)}</Code>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function AuditEventDialog({ event, onClose, category }: { event: AuditEvent; onClose: () => void; category: string }) {
  const t = useTranslations("admin.system.audit");
  const when = useWhen();
  const [personal, setPersonal] = useState(false);
  const details = Object.keys(event.details ?? {}).length;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={t("dialogTitle", { seq: formatNumber(event.seq, { locale: when.locale }) })} description={when.full(event.at)}>
        <div className="space-y-4">
          <dl className="grid grid-cols-3 gap-2 text-sm">
            <dt className="text-muted">{t("col.action")}</dt>
            <dd className="col-span-2">
              <Code>{event.action}</Code> · {category}
            </dd>
            <dt className="text-muted">{t("col.actor")}</dt>
            <dd className="col-span-2">{event.actor_id ? <Code>{event.actor_id}</Code> : t("system")}</dd>
            <dt className="text-muted">{t("col.target")}</dt>
            <dd className="col-span-2">{event.target_type ? <Code>{`${event.target_type} · ${event.target_id}`}</Code> : "—"}</dd>
            <dt className="text-muted">{t("col.org")}</dt>
            <dd className="col-span-2">{event.organization_id ? <Code>{event.organization_id}</Code> : "—"}</dd>
            <dt className="text-muted">{t("hash")}</dt>
            <dd className="col-span-2">
              <Code>{event.hash}</Code>
            </dd>
          </dl>
          <Pairs data={event.meta} label={t("meta")} />
          {event.redacted ? (
            <p className="text-sm text-muted">{t("redactedHelp")}</p>
          ) : details > 0 ? (
            personal ? (
              <Pairs data={event.details} label={t("personal")} />
            ) : (
              <Button variant="secondary" size="sm" onClick={() => setPersonal(true)}>
                {t("showPersonal", { count: details })}
              </Button>
            )
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AuditChainCheck() {
  const t = useTranslations("admin.system.audit.chain");
  const errorText = useErrorText();
  const locale = useLocale() as AppLocale;
  const check = useAuditChainCheck();
  const n = (v: number) => formatNumber(v, { locale });
  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-default">{t("title")}</h2>
          <p className="mt-1 text-sm text-muted">{t("help")}</p>
        </div>
        <Button variant="secondary" loading={check.isPending} onClick={() => check.mutate()}>
          {t("run")}
        </Button>
      </div>
      <div aria-live="polite">
        {check.isError && <Alert tone="danger" title={errorText(check.error)} />}
        {check.data &&
          (check.data.ok ? (
            <Alert tone="success" title={t("valid", { count: check.data.checked, shown: n(check.data.checked) })}>
              {check.data.head_seq ? t("head", { seq: n(check.data.head_seq) }) : null}
            </Alert>
          ) : (
            <Alert
              tone="danger"
              title={t("broken", { seq: check.data.broken_at !== null ? n(check.data.broken_at) : "?" })}
            >
              <span dir="ltr">{check.data.reason}</span>
            </Alert>
          ))}
      </div>
    </Card>
  );
}

/* ── System log (SCR-ADM-040, FE-ADMIN-020) ───────────────────────────────── */

const LOG_TONE: Record<string, "success" | "info" | "danger" | "warning" | "neutral"> = {
  create: "success", update: "info", delete: "danger", approve: "success", reject: "warning", ban: "danger", config: "warning", login: "neutral", logout: "neutral",
};
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * The older admin log (`audit-log/`), replacing the legacy page (English only, fixed record-type list that didn't
 * match what the backend writes, no error state). Filters in the address go to the backend; entries open a dialog
 * with before/after. Points to the audit trail, which mirrors this log and is where readers are moving.
 */
export function SystemLogPage() {
  const t = useTranslations("admin.systemLog");
  const when = useWhen();
  const search = useSearchParams();
  const setParams = useSetParams();
  const filters = readLogFilters(search);
  const list = useSystemLog(filters);
  const [open, setOpen] = useState<AuditLogEntry | null>(null);
  const action = (a: string) => (t.has(`action.${a}`) ? t(`action.${a}` as "action.create") : a);
  const pages = list.data ? Math.max(1, Math.ceil(list.data.count / LOG_PAGE)) : 1;
  const n = (v: number) => formatNumber(v, { locale: when.locale });
  const openButton = (e: AuditLogEntry) => (
    <Button size="sm" variant="secondary" onClick={() => setOpen(e)} aria-label={t("openNamed", { id: n(e.id) })}>
      {t("open")}
    </Button>
  );

  const columns = useMemo<ColumnDef<AuditLogEntry>[]>(
    () => [
      { id: "when", header: t("col.when"), enableSorting: false, cell: ({ row }) => when.time(row.original.created_at) },
      { id: "action", header: t("col.action"), enableSorting: false, cell: ({ row }) => <StatusBadge tone={LOG_TONE[row.original.action] ?? "neutral"} label={action(row.original.action)} /> },
      {
        id: "target",
        header: t("col.target"),
        enableSorting: false,
        cell: ({ row }) => (row.original.target_model ? <Code>{row.original.target_id ? `${row.original.target_model} · ${row.original.target_id.slice(0, 12)}` : row.original.target_model}</Code> : <span className="text-subtle">—</span>),
      },
      { id: "actor", header: t("col.actor"), enableSorting: false, cell: ({ row }) => (row.original.actor_phone ? <bdi className="font-mono text-xs">{row.original.actor_phone}</bdi> : <span className="text-sm text-muted">{t("system")}</span>) },
      { id: "detail", header: t("col.detail"), enableSorting: false, cell: ({ row }) => <span className="line-clamp-2 max-w-sm text-sm" dir="auto">{row.original.detail || "—"}</span> },
      { id: "open", header: () => <span className="sr-only">{t("col.open")}</span>, enableSorting: false, cell: ({ row }) => openButton(row.original) },
    ],
    // The helpers only read the values listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, when.locale],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")} />
      <Alert tone="info" title={t("older.title")}>
        {t.rich("older.body", { trail: (chunks) => <Link href="/admin/audit-events" className="font-medium underline">{chunks}</Link> })}
      </Alert>
      <SystemLogFilters key={search.toString()} />
      {list.data && <p className="text-sm text-muted">{t("count", { count: list.data.count, shown: n(list.data.count) })}</p>}
      <DataTable
        caption={t("title")}
        data={list.data?.results ?? []}
        columns={columns}
        getRowId={(e) => String(e.id)}
        loading={list.isPending}
        error={list.error}
        onRetry={() => void list.refetch()}
        empty={<EmptyState title={t("empty")} />}
        renderCard={(e) => (
          <div className="space-y-1">
            <div className="flex items-start justify-between gap-2">
              <StatusBadge tone={LOG_TONE[e.action] ?? "neutral"} label={action(e.action)} />
              {openButton(e)}
            </div>
            {e.target_model && <Code>{e.target_model}</Code>}
            <p className="text-xs text-muted">{when.rel(e.created_at)}</p>
          </div>
        )}
      />
      <Pager page={filters.page} pages={pages} onPage={(p) => setParams({ page: p > 1 ? String(p) : null })} />
      {open && <SystemLogDialog entry={open} action={action(open.action)} onClose={() => setOpen(null)} />}
    </div>
  );
}

function SystemLogFilters() {
  const t = useTranslations("admin.systemLog");
  const search = useSearchParams();
  const setParams = useSetParams();
  const f = readLogFilters(search);
  const [v, setV] = useState({ actor: f.actor, model: f.model, targetId: f.targetId });
  const action = (a: string) => (t.has(`action.${a}`) ? t(`action.${a}` as "action.create") : a);
  const any = f.action || f.actor || f.model || f.targetId;
  return (
    <Card className="p-4">
      <form
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          setParams({ actor: v.actor.trim() || null, model: v.model.trim() || null, target_id: v.targetId.trim() || null });
        }}
      >
        <Field label={t("filter.action")}>
          <Select value={f.action || "all"} onValueChange={(x) => setParams({ action: x === "all" ? null : x })} options={[{ value: "all", label: t("filter.all") }, ...LOG_ACTIONS.map((a) => ({ value: a, label: action(a) }))]} />
        </Field>
        <Field label={t("filter.actor")} helper={t("filter.actorHelp")}>
          <Input dir="ltr" inputMode="tel" maxLength={100} value={v.actor} onChange={(e) => setV({ ...v, actor: e.target.value })} />
        </Field>
        <Field label={t("filter.model")} helper={t("filter.modelHelp")}>
          <Input dir="ltr" maxLength={100} spellCheck={false} value={v.model} onChange={(e) => setV({ ...v, model: e.target.value })} />
        </Field>
        <Field label={t("filter.targetId")}>
          <Input dir="ltr" maxLength={100} spellCheck={false} value={v.targetId} onChange={(e) => setV({ ...v, targetId: e.target.value })} />
        </Field>
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
          <Button type="submit">{t("filter.apply")}</Button>
          {any && (
            <Button type="button" variant="secondary" onClick={() => setParams({ action: null, actor: null, model: null, target_id: null })}>
              {t("filter.clear")}
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}

function SystemLogDialog({ entry, action, onClose }: { entry: AuditLogEntry; action: string; onClose: () => void }) {
  const t = useTranslations("admin.systemLog");
  const when = useWhen();
  const side = (v: unknown, label: string) =>
    isRecord(v) ? (
      <Pairs data={v} label={label} />
    ) : v == null ? null : (
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-default">{label}</h3>
        <Code>{show(v)}</Code>
      </div>
    );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={t("dialogTitle", { id: formatNumber(entry.id, { locale: when.locale }) })} description={when.full(entry.created_at)}>
        <div className="space-y-4">
          <dl className="grid grid-cols-3 gap-2 text-sm">
            <dt className="text-muted">{t("col.action")}</dt>
            <dd className="col-span-2">{action}</dd>
            <dt className="text-muted">{t("col.target")}</dt>
            <dd className="col-span-2">{entry.target_model ? <Code>{[entry.target_model, entry.target_id].filter(Boolean).join(" · ")}</Code> : "—"}</dd>
            <dt className="text-muted">{t("col.actor")}</dt>
            <dd className="col-span-2">{entry.actor_phone ? <bdi className="font-mono">{entry.actor_phone}</bdi> : t("system")}</dd>
            <dt className="text-muted">{t("ip")}</dt>
            <dd className="col-span-2">{entry.ip_address ? <Code>{entry.ip_address}</Code> : "—"}</dd>
            <dt className="text-muted">{t("col.detail")}</dt>
            <dd className="col-span-2 whitespace-pre-line" dir="auto">{entry.detail || "—"}</dd>
          </dl>
          {side(entry.before, t("before"))}
          {side(entry.after, t("after"))}
          {entry.before == null && entry.after == null && <p className="text-sm text-muted">{t("noChanges")}</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
