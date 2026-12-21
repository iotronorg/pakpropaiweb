"use client";

/**
 * SCR-ORG-108 Integrations (FE-ORG-P3) at /w/[orgId]/settings/integrations (+ /[id]): listing feeds from
 * portals the organization has a partner account with (Zameen, Bayut, Property Finder, Rightmove, Zillow,
 * or its own REST feed), and the conflicts a sync found. Owners and org admins (`integrations.manage`).
 *
 * Keys and secrets are write-only: the backend reads them back masked; an empty box keeps the stored one.
 * "Test" asks the portal for one listing. A refused key, a wrong address, an unreachable portal or an answer
 * that is not a feed comes back as `error` with a `code` (backend KI-149), shown with its own advice;
 * `connected` with no listings means the key works and the account is empty.
 */
import { ArrowLeft, Lock, Plug, Plus, RefreshCw, Trash2, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Choice";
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
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDateTime, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import {
  BASE_URL_MAX,
  CONFLICT_RULES,
  DIRECTIONS,
  MASK,
  PAGE_SIZE,
  PLATFORMS,
  RESOLUTIONS,
  connectionForm,
  emptyConnection,
  useConflicts,
  useConnection,
  useConnectionAction,
  useConnectionLogs,
  useConnections,
  useResolveConflict,
  useSaveConnection,
  testReason,
  validBaseUrl,
  type ConnectionForm,
  type ExternalPlatformConnection,
  type SyncConflictAlert,
  type TestResult,
} from "./org-tools-api";
import { SettingsHeader, SettingsLayout, useUnsavedWarning } from "./parts";

const SYNC_TONES: Record<string, Tone> = { idle: "neutral", syncing: "info", error: "danger", paused: "warning" };

function Gate({ children }: { children: ReactNode }) {
  const t = useTranslations("orgTools.integrations");
  if (!useCapabilities().has("integrations.manage")) return <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} />;
  return <>{children}</>;
}

function useDate() {
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  return (v: string | null | undefined) => formatDateTime(v, { locale, timeZone });
}

function SyncChip({ status, active }: { status: string; active: boolean | undefined }) {
  const t = useTranslations("orgTools.integrations");
  if (active === false) return <StatusBadge tone="neutral" label={t("off")} />;
  return <StatusBadge tone={SYNC_TONES[status] ?? "neutral"} label={t.has(`sync.${status}`) ? t(`sync.${status}`) : status} />;
}

/* ── List ───────────────────────────────────────────────────────────────── */

const TABS = ["connections", "conflicts"] as const;

export function IntegrationsPage({ orgId }: { orgId: string }) {
  const t = useTranslations("orgTools.integrations");
  return (
    <SettingsLayout>
      <SettingsHeader orgId={orgId} icon={<Plug />} title={t("title")} subtitle={t("subtitle")} />
      <Gate>
        <IntegrationTabs orgId={orgId} />
      </Gate>
    </SettingsLayout>
  );
}

function IntegrationTabs({ orgId }: { orgId: string }) {
  const t = useTranslations("orgTools.integrations");
  const [tab, setTab] = useTabParam(TABS);
  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList aria-label={t("tabs.label")}>
        {TABS.map((v) => (
          <TabsTrigger key={v} value={v}>
            {t(`tabs.${v}`)}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="connections">
        <ConnectionList orgId={orgId} />
      </TabsContent>
      <TabsContent value="conflicts">
        <ConflictList orgId={orgId} />
      </TabsContent>
    </Tabs>
  );
}

function ConnectionList({ orgId }: { orgId: string }) {
  const t = useTranslations("orgTools.integrations");
  const date = useDate();
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const q = useConnections(orgId, page);
  const router = useRouter();

  return (
    <Card>
      <CardHeader
        level={2}
        title={t("list.title")}
        description={t("list.body")}
        actions={
          <Button icon={<Plus aria-hidden className="size-4" />} onClick={() => setAdding(true)}>
            {t("add")}
          </Button>
        }
      />
      {q.isPending ? (
        <div className="p-4">
          <SkeletonRows rows={3} />
        </div>
      ) : q.error ? (
        <div className="p-4">
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        </div>
      ) : q.data.results.length === 0 ? (
        <div className="p-4">
          <EmptyState icon={<Plug />} title={t("empty.title")} description={t("empty.body")} />
        </div>
      ) : (
        <>
          <ul className="divide-y divide-[var(--ds-border-default)]">
            {q.data.results.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/w/${orgId}/settings/integrations/${encodeURIComponent(c.id)}`}
                  className="flex flex-col gap-1 px-4 py-3 hover:bg-[var(--ds-bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="flex flex-wrap items-center gap-2 font-medium text-default">
                    {t(`platforms.${c.platform}`)}
                    <SyncChip status={c.sync_status} active={c.is_active} />
                  </span>
                  <span className="text-xs text-muted">
                    {t(`directions.${c.sync_direction ?? "inbound"}`)} · {c.last_synced_at ? t("lastSync", { date: date(c.last_synced_at) }) : t("neverSynced")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {q.data.count > PAGE_SIZE && (
            <div className="p-4">
              <Pagination page={page} pageSize={PAGE_SIZE} total={q.data.count} onPage={setPage} />
            </div>
          )}
        </>
      )}
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent title={t("form.addTitle")} description={t("form.addBody")} size="lg">
          <ConnectionEditor
            orgId={orgId}
            initial={emptyConnection}
            onCancel={() => setAdding(false)}
            onSaved={(c) => {
              setAdding(false);
              router.push(`/w/${orgId}/settings/integrations/${encodeURIComponent(c.id)}`);
            }}
          />
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function ConflictList({ orgId }: { orgId: string }) {
  const t = useTranslations("orgTools.integrations");
  const date = useDate();
  const [page, setPage] = useState(1);
  const q = useConflicts(orgId, page);
  if (q.isPending) return <SkeletonRows rows={3} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (q.data.results.length === 0) return <EmptyState icon={<Zap />} title={t("conflicts.empty.title")} description={t("conflicts.empty.body")} />;
  return (
    <Card>
      <CardHeader level={2} title={t("conflicts.title")} description={t("conflicts.body")} />
      <ul className="divide-y divide-[var(--ds-border-default)]">
        {q.data.results.map((a) => (
          <ConflictRow key={a.id} orgId={orgId} alert={a} date={date} />
        ))}
      </ul>
      {q.data.count > PAGE_SIZE && (
        <div className="p-4">
          <Pagination page={page} pageSize={PAGE_SIZE} total={q.data.count} onPage={setPage} />
        </div>
      )}
    </Card>
  );
}

/** Field names the portal changed, from the conflict's `external_delta` (values are not shown: they may be anything). */
function changedFields(delta: unknown): string[] {
  return delta && typeof delta === "object" && !Array.isArray(delta) ? Object.keys(delta as object).slice(0, 8) : [];
}

function ConflictRow({ orgId, alert, date }: { orgId: string; alert: SyncConflictAlert; date: (v: string | null | undefined) => string }) {
  const t = useTranslations("orgTools.integrations");
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const resolve = useResolveConflict(orgId);
  const open = !alert.resolution || alert.resolution === "pending";
  const fields = changedFields(alert.external_delta);
  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Link className="font-medium text-default underline-offset-2 hover:underline" href={`/w/${orgId}/listings/${encodeURIComponent(alert.property)}`}>
          {t("conflicts.listing")}
        </Link>
        <StatusBadge tone={open ? "warning" : "success"} label={open ? t("conflicts.open") : t(`conflicts.resolved.${alert.resolution}`)} />
        <span className="text-xs text-muted">{date(alert.created_at)}</span>
      </div>
      {fields.length > 0 && <p className="text-sm text-muted">{t("conflicts.fields", { fields: fields.join(", ") })}</p>}
      {open && (
        <div className="flex flex-wrap gap-2">
          {RESOLUTIONS.map((r) => (
            <Button
              key={r}
              size="sm"
              variant={r === "internal_wins" ? "primary" : "secondary"}
              disabled={resolve.isPending}
              onClick={() =>
                resolve.mutate(
                  { id: alert.id, resolution: r },
                  {
                    onSuccess: () => toast({ tone: "success", title: t("conflicts.done") }),
                    onError: (e) => toast({ tone: "error", title: t("conflicts.failed"), description: errorMessage(e) }),
                  },
                )
              }
            >
              {t(`conflicts.actions.${r}`)}
            </Button>
          ))}
        </div>
      )}
    </li>
  );
}

/* ── Form (add and edit) ─────────────────────────────────────────────────── */

function ConnectionEditor({
  orgId,
  id,
  initial,
  stored,
  onSaved,
  onCancel,
}: {
  orgId: string;
  id?: string;
  initial: ConnectionForm;
  stored?: ExternalPlatformConnection;
  onSaved: (c: ExternalPlatformConnection) => void;
  onCancel?: () => void;
}) {
  const t = useTranslations("orgTools.integrations");
  const errorMessage = useErrorMessage();
  const save = useSaveConnection(orgId, id);
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  useUnsavedWarning(dirty && !!id);
  const set = <K extends keyof ConnectionForm>(k: K, v: ConnectionForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const custom = form.platform === "custom";
  const urlError = tried && ((custom && !form.base_url.trim()) || !validBaseUrl(form.base_url)) ? t("form.urlInvalid") : undefined;
  const keyStored = stored?.api_key === MASK;
  const secretStored = stored?.api_secret === MASK;
  const keyError = tried && !form.api_key.trim() && !keyStored ? t("form.keyRequired") : undefined;

  function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if ((custom && !form.base_url.trim()) || !validBaseUrl(form.base_url) || (!form.api_key.trim() && !keyStored)) return;
    save.mutate(form, { onSuccess: (c) => onSaved(c) });
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {save.error && (
        <Alert tone="danger" title={t("form.failed")}>
          {errorMessage(save.error)}
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("form.platform")}>
          <Select value={form.platform} disabled={!!id} onValueChange={(v) => set("platform", v)} options={PLATFORMS.map((p) => ({ value: p, label: t(`platforms.${p}`) }))} />
        </Field>
        <Field label={t("form.baseUrl")} helper={custom ? t("form.baseUrlCustom") : t("form.baseUrlOptional")} error={urlError} required={custom}>
          <Input dir="ltr" type="url" inputMode="url" maxLength={BASE_URL_MAX} value={form.base_url} placeholder="https://" onChange={(e) => set("base_url", e.target.value)} />
        </Field>
        <Field
          label={
            <span className="inline-flex items-center gap-2">
              {t("form.apiKey")}
              {keyStored && <StatusBadge tone="success" label={t("form.stored")} />}
            </span>
          }
          helper={keyStored ? t("form.keep") : undefined}
          error={keyError}
          required={!keyStored}
        >
          <Input dir="ltr" type="password" autoComplete="off" value={form.api_key} onChange={(e) => set("api_key", e.target.value)} />
        </Field>
        <Field
          label={
            <span className="inline-flex items-center gap-2">
              {t("form.apiSecret")}
              {secretStored && <StatusBadge tone="success" label={t("form.stored")} />}
            </span>
          }
          helper={secretStored ? t("form.keep") : t("form.secretOptional")}
        >
          <Input dir="ltr" type="password" autoComplete="off" value={form.api_secret} onChange={(e) => set("api_secret", e.target.value)} />
        </Field>
        <Field label={t("form.direction")}>
          <Select value={form.sync_direction} onValueChange={(v) => set("sync_direction", v)} options={DIRECTIONS.map((d) => ({ value: d, label: t(`directions.${d}`) }))} />
        </Field>
        <Field label={t("form.conflictRule")}>
          <Select value={form.conflict_resolution} onValueChange={(v) => set("conflict_resolution", v)} options={CONFLICT_RULES.map((r) => ({ value: r, label: t(`rules.${r}`) }))} />
        </Field>
      </div>
      <Switch label={t("form.active")} description={t("form.activeBody")} checked={form.is_active} onCheckedChange={(v) => set("is_active", v)} />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            {t("form.cancel")}
          </Button>
        )}
        <Button type="submit" loading={save.isPending} disabled={!!id && !dirty}>
          {id ? t("form.save") : t("form.create")}
        </Button>
      </div>
    </form>
  );
}

/* ── Detail ─────────────────────────────────────────────────────────────── */

export function IntegrationDetailPage({ orgId, id }: { orgId: string; id: string }) {
  const t = useTranslations("orgTools.integrations");
  return (
    <SettingsLayout>
      <header>
        <Link
          href={`/w/${orgId}/settings/integrations`}
          className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
          {t("back")}
        </Link>
      </header>
      <Gate>
        <Detail orgId={orgId} id={id} />
      </Gate>
    </SettingsLayout>
  );
}

function Detail({ orgId, id }: { orgId: string; id: string }) {
  const t = useTranslations("orgTools.integrations");
  const date = useDate();
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const router = useRouter();
  const q = useConnection(orgId, id);
  const action = useConnectionAction(orgId, id);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [round, setRound] = useState(0);

  // The page keeps a heading while the connection loads or can't be read.
  const placeholder = (body: ReactNode) => (
    <>
      <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
        <Plug aria-hidden className="size-6 text-muted" />
        {t("detailTitle")}
      </h1>
      {body}
    </>
  );
  if (q.isPending) return placeholder(<SkeletonRows rows={6} />);
  if (q.error) return placeholder(<ErrorState error={q.error} onRetry={() => q.refetch()} variant="page" />);
  const c = q.data;
  const syncing = c.sync_status === "syncing";

  return (
    <>
      <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold text-default">
        <Plug aria-hidden className="size-6 text-muted" />
        {t(`platforms.${c.platform}`)}
        <SyncChip status={c.sync_status} active={c.is_active} />
      </h1>
      <p className="text-sm text-muted">{c.last_synced_at ? t("lastSync", { date: date(c.last_synced_at) }) : t("neverSynced")}</p>
      {c.sync_status === "error" && (
        <Alert tone="danger" title={t("syncError")}>
          {c.error_detail || t("syncErrorBody")}
        </Alert>
      )}
      {testResult?.ok === false && (
        <Alert tone="danger" title={t("test.error")}>
          {t(`test.reasons.${testReason(testResult.code)}`)}
        </Alert>
      )}
      {testResult?.ok && (
        <Alert tone={testResult.listings > 0 ? "success" : "warning"} title={testResult.listings > 0 ? t("test.ok") : t("test.none")}>
          {testResult.listings > 0 ? t("test.okBody") : t("test.noneBody")}
        </Alert>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          icon={<Zap aria-hidden className="size-4" />}
          loading={action.isPending && action.variables === "test"}
          disabled={action.isPending}
          onClick={() =>
            action.mutate("test", {
              onSuccess: (r) => {
                const res = r as { status?: string; listings?: number; code?: string };
                setTestResult(
                  res.status === "connected" ? { ok: true, listings: res.listings ?? 0 } : { ok: false, code: res.code },
                );
              },
              onError: (e) => toast({ tone: "error", title: t("test.failed"), description: errorMessage(e) }),
            })
          }
        >
          {t("test.run")}
        </Button>
        <Button
          variant="secondary"
          icon={<RefreshCw aria-hidden className="size-4" />}
          loading={(action.isPending && action.variables === "sync") || syncing}
          disabled={action.isPending || syncing || c.is_active === false}
          onClick={() =>
            action.mutate("sync", {
              onSuccess: () => toast({ tone: "success", title: t("syncQueued") }),
              onError: (e) => toast({ tone: "error", title: t("syncFailed"), description: errorMessage(e) }),
            })
          }
        >
          {syncing ? t("syncing") : t("syncNow")}
        </Button>
        <Button variant="ghost" icon={<Trash2 aria-hidden className="size-4" />} disabled={action.isPending} onClick={() => setConfirmDelete(true)}>
          {t("delete")}
        </Button>
      </div>
      <Card>
        <CardHeader level={2} title={t("form.editTitle")} />
        <div className="px-4 pb-4">
          <ConnectionEditor
            key={`${round}:${JSON.stringify(c)}`}
            orgId={orgId}
            id={id}
            stored={c}
            initial={connectionForm(c)}
            onSaved={() => {
              toast({ tone: "success", title: t("form.saved") });
              setRound((r) => r + 1);
            }}
          />
        </div>
      </Card>
      <Logs orgId={orgId} id={id} date={date} />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t("deleteConfirm.title")}
        description={t("deleteConfirm.body")}
        confirmLabel={t("delete")}
        destructive
        onConfirm={() =>
          action.mutateAsync("delete").then(
            () => {
              toast({ tone: "success", title: t("deleted") });
              router.replace(`/w/${orgId}/settings/integrations`);
            },
            (e) => toast({ tone: "error", title: t("deleteFailed"), description: errorMessage(e) }),
          )
        }
      />
    </>
  );
}

const LOG_TONES: Record<string, Tone> = { delivered: "success", failed: "danger", pending: "info" };

function Logs({ orgId, id, date }: { orgId: string; id: string; date: (v: string | null | undefined) => string }) {
  const t = useTranslations("orgTools.integrations.logs");
  const q = useConnectionLogs(orgId, id);
  return (
    <Card>
      <CardHeader level={2} title={t("title")} description={t("body")} />
      <div className="px-4 pb-4">
        {q.isPending ? (
          <SkeletonRows rows={3} />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : q.data.length === 0 ? (
          <p className="text-sm text-muted">{t("empty")}</p>
        ) : (
          <ul className="divide-y divide-[var(--ds-border-default)]">
            {q.data.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span className="font-mono text-xs" dir="ltr">
                  {r.event_type}
                </span>
                <span className="flex items-center gap-2">
                  <StatusBadge tone={LOG_TONES[r.status ?? ""] ?? "neutral"} label={t.has(`status.${r.status}`) ? t(`status.${r.status}`) : String(r.status ?? "")} />
                  <span className="text-xs text-muted">{t("attempts", { count: r.attempt_count ?? 0 })}</span>
                  <span className="text-xs text-muted">{date(r.delivered_at ?? r.created_at)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
