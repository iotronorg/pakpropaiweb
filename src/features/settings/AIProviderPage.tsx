"use client";

/**
 * SCR-ORG-109 AI provider at /w/[orgId]/settings/ai-provider (backend ADR-115): the organization answers with
 * RealTron's AI or with its own Local, Gemini, Claude, OpenAI or DeepSeek account. Pick a provider, fill in its
 * settings, test, then switch. The server tests again before it switches, so nothing here can mark a provider as
 * working. Keys are write-only.
 */
import { Bot, Check, Lock, Minus, RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox, Switch } from "@/components/ui/Choice";
import { Combobox } from "@/components/ui/Combobox";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDateTime, formatNumber, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import {
  formAbilities,
  missingFields,
  providerBody,
  providerCode,
  providerForm,
  serverFields,
  useAIProviderModels,
  useAIProviders,
  useRealtronAI,
  useRemoveAIProvider,
  useSaveAIProvider,
  useTestAIProvider,
  type AIProvider,
  type AIProviderEnum,
  type AIProviderList,
  type FieldCode,
  type ProviderCode,
  type ProviderForm,
} from "./ai-provider-api";
import { ProviderLogo } from "./ai-provider-logos";
import { SettingsHeader, SettingsLayout, useUnsavedWarning } from "./parts";

const STATE_TONE: Record<AIProvider["state"], Tone> = {
  not_configured: "neutral",
  incomplete: "warning",
  untested: "warning",
  failed: "danger",
  connected: "info",
  active: "success",
};

export function AIProviderPage({ orgId }: { orgId: string }) {
  const t = useTranslations("aiProvider");
  const caps = useCapabilities();
  return (
    <SettingsLayout>
      <SettingsHeader orgId={orgId} icon={<Bot />} title={t("title")} subtitle={t("subtitle")} />
      {caps.has("org.settings") ? <Screen orgId={orgId} /> : <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} />}
    </SettingsLayout>
  );
}

function Screen({ orgId }: { orgId: string }) {
  const q = useAIProviders(orgId);
  if (q.isPending) return <SkeletonRows rows={6} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} variant="page" />;
  return <Providers orgId={orgId} data={q.data} />;
}

function Providers({ orgId, data }: { orgId: string; data: AIProviderList }) {
  const t = useTranslations("aiProvider");
  const [picked, setPicked] = useState<AIProviderEnum | null>(data.active || null);
  // What was typed for each provider stays while the person looks at another one.
  const [drafts, setDrafts] = useState<Partial<Record<AIProviderEnum, ProviderForm>>>({});
  const current = data.results.find((p) => p.provider === picked);
  const changed = (p: AIProvider) => !!drafts[p.provider] && JSON.stringify(drafts[p.provider]) !== JSON.stringify(providerForm(p));
  useUnsavedWarning(data.results.some(changed));

  return (
    <div className="space-y-4">
      <InUse orgId={orgId} data={data} />
      <section aria-labelledby="ai-provider-pick" className="space-y-3">
        <div>
          <h2 id="ai-provider-pick" className="text-base font-semibold text-default">
            {t("pick.title")}
          </h2>
          <p className="text-sm text-muted">{t("pick.body")}</p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.results.map((p) => (
            <li key={p.provider}>
              <ProviderCard provider={p} selected={p.provider === picked} onSelect={() => setPicked(p.provider)} />
            </li>
          ))}
        </ul>
      </section>
      {current && (
        <ProviderSettings
          key={current.provider}
          orgId={orgId}
          stored={current}
          form={drafts[current.provider] ?? providerForm(current)}
          dirty={changed(current)}
          onChange={(f) => setDrafts((d) => ({ ...d, [current.provider]: f }))}
          onSaved={() => setDrafts((d) => ({ ...d, [current.provider]: undefined }))}
        />
      )}
      <Card>
        <CardHeader level={2} title={t("always.title")} />
        <div className="space-y-2 p-4 text-sm text-default">
          <p>{t("always.body")}</p>
          <ul className="list-disc space-y-1 ps-5 text-muted">
            <li>{t("always.photos")}</li>
            <li>{t("always.score")}</li>
            <li>{t("always.documents")}</li>
          </ul>
        </div>
      </Card>
    </div>
  );
}

/** Which AI answers now, and the way back to RealTron's. */
function InUse({ orgId, data }: { orgId: string; data: AIProviderList }) {
  const t = useTranslations("aiProvider");
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const back = useRealtronAI(orgId);
  const active = data.results.find((p) => p.is_active);
  if (!active) {
    return (
      <Alert tone="info" title={t("inUse.platform")}>
        {t("inUse.platformBody")}
      </Alert>
    );
  }
  const name = t(`providers.${active.provider}.name`);
  const failing = active.last_error_code;
  return (
    <>
      <Alert
        tone={failing ? "danger" : "success"}
        title={failing ? t("inUse.failing", { name }) : t("inUse.own", { name })}
        action={
          <Button variant="secondary" size="sm" onClick={() => setAsking(true)}>
            {t("inUse.back")}
          </Button>
        }
      >
        {failing ? (
          <>
            {t(`codes.${providerCode(failing)}`)} {t("inUse.failingBody")}
          </>
        ) : (
          t.rich("inUse.model", { model: active.model, b: (c) => <bdi dir="ltr">{c}</bdi> })
        )}
      </Alert>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={t("inUse.backTitle")}
        description={t("inUse.backBody", { name })}
        confirmLabel={t("inUse.back")}
        onConfirm={async () => {
          await back.mutateAsync();
          toast({ tone: "success", title: t("inUse.backDone") });
        }}
      />
    </>
  );
}

function ProviderCard({ provider: p, selected, onSelect }: { provider: AIProvider; selected: boolean; onSelect: () => void }) {
  const t = useTranslations("aiProvider");
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "flex h-full w-full flex-col gap-2 rounded-card border bg-surface p-4 text-start transition-colors duration-150",
        "hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        selected ? "border-[var(--ds-brand-solid)] ring-1 ring-[var(--ds-brand-solid)]" : "border-default hover:border-strong",
      )}
    >
      <span className="flex w-full items-center gap-3">
        <ProviderLogo provider={p.provider} className="size-6 shrink-0 text-default" />
        <span className="min-w-0 flex-1 font-semibold text-default">{t(`providers.${p.provider}.name`)}</span>
        {selected && <Check aria-hidden className="size-4 shrink-0 text-brand-fg" />}
      </span>
      <span className="flex-1 text-sm text-muted">{t(`providers.${p.provider}.body`)}</span>
      <span className="flex flex-wrap gap-1.5">
        <StatusBadge tone={STATE_TONE[p.state]} label={t(`state.${p.state}`)} />
        {p.is_active && p.last_error_code && <StatusBadge tone="danger" label={t("state.failed")} />}
      </span>
    </button>
  );
}

type Notice = { ok: true } | { ok: false; code: ProviderCode; notSaved: boolean };

function ProviderSettings({
  orgId,
  stored,
  form,
  dirty,
  onChange,
  onSaved,
}: {
  orgId: string;
  stored: AIProvider;
  form: ProviderForm;
  dirty: boolean;
  onChange: (f: ProviderForm) => void;
  onSaved: () => void;
}) {
  const t = useTranslations("aiProvider");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const save = useSaveAIProvider(orgId);
  const test = useTestAIProvider(orgId);
  const models = useAIProviderModels();
  const remove = useRemoveAIProvider(orgId);
  const [errors, setErrors] = useState<Record<string, FieldCode>>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [typing, setTyping] = useState(false);
  const [asking, setAsking] = useState<"use" | "remove" | null>(null);

  const p = stored.provider;
  const name = t(`providers.${p}.name`);
  const busy = save.isPending || test.isPending;
  const accepts = (k: string) => stored.accepted_options.includes(k);
  const can = formAbilities(stored, form);
  const lacksSome = !can.transcription || !can.embeddings;

  function set<K extends keyof ProviderForm>(key: K, value: ProviderForm[K]) {
    onChange({ ...form, [key]: value });
    setNotice(null);
    setErrors({});
    if (key === "api_key" || key === "base_url" || key === "api_format") models.reset();
  }

  /** Field problems are shown on the fields; anything else in a toast. */
  function refused(error: unknown, title: string) {
    const fields = serverFields(error);
    if (Object.keys(fields).length) setErrors(fields);
    else toast({ tone: "error", title, description: errorMessage(error) });
  }

  function complete(ignoreModel = false): boolean {
    const missing = missingFields(stored, form);
    if (ignoreModel) delete missing.model;
    setErrors(missing);
    return Object.keys(missing).length === 0;
  }

  function runTest() {
    if (!complete()) return;
    setNotice(null);
    test.mutate(
      { provider: p, body: providerBody(stored, form) },
      {
        onSuccess: (r) => setNotice(r.ok ? { ok: true } : { ok: false, code: providerCode(r.code ?? ""), notSaved: false }),
        onError: (e) => refused(e, t("test.failed")),
      },
    );
  }

  async function runSave(activate: boolean) {
    setNotice(null);
    try {
      await save.mutateAsync({ provider: p, body: providerBody(stored, form), activate });
      onSaved();
      toast({ tone: "success", title: activate ? t("save.switched", { name }) : t("save.saved") });
    } catch (e) {
      const { code } = toApiError(e);
      if (code.startsWith("ai_provider.")) setNotice({ ok: false, code: providerCode(code.slice("ai_provider.".length)), notSaved: true });
      else refused(e, t("save.failed"));
    }
  }

  function loadModels() {
    if (!complete(true)) return;
    models.mutate(
      { provider: p, body: providerBody(stored, form) },
      {
        onSuccess: () => setTyping(false),
        onError: (e) => {
          const { code } = toApiError(e);
          if (code.startsWith("ai_provider.")) setNotice({ ok: false, code: providerCode(code.slice("ai_provider.".length)), notSaved: false });
          else refused(e, t("model.failed"));
        },
      },
    );
  }

  const err = (k: string) => (errors[k] ? t(`fieldErrors.${errors[k]}`) : undefined);
  const list = models.data?.results;
  const options = (list ?? []).map((m) => ({ value: m.id, label: m.label === m.id ? m.id : `${m.label} (${m.id})` }));

  const modelName = (k: "vision_model" | "transcription_model" | "embedding_model") =>
    accepts(k) && (
      <Field label={<Label text={t(`fields.${k}`)} optional={t("optional")} />} helper={t(`helpers.${p === "openai" ? "openai" : "local"}.${k}`)} error={err(`options.${k}`)}>
        <Input dir="ltr" autoComplete="off" spellCheck={false} maxLength={120} value={form[k]} onChange={(e) => set(k, e.target.value)} />
      </Field>
    );

  return (
    <form
      noValidate
      aria-labelledby="ai-provider-form"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (dirty && !busy && complete()) void runSave(false);
      }}
    >
      <Card>
        <div className="flex items-center gap-3 border-b border-default px-4 py-3">
          <ProviderLogo provider={p} className="size-5 shrink-0 text-default" />
          <h2 id="ai-provider-form" className="min-w-0 flex-1 text-base font-semibold text-default">
            {t("form.title", { name })}
          </h2>
        </div>
        <div className="space-y-4 p-4">
          <p className="text-sm text-muted">{t(`providers.${p}.help`)}</p>

          {accepts("api_format") && (
            <Field label={t("fields.api_format")} helper={t("helpers.api_format")} error={err("options.api_format")} className="max-w-sm">
              <Select
                value={form.api_format}
                onValueChange={(v) => set("api_format", v as ProviderForm["api_format"])}
                options={[
                  { value: "openai", label: t("formats.openai") },
                  { value: "ollama", label: t("formats.ollama") },
                ]}
              />
            </Field>
          )}

          {stored.base_url_mode !== "none" && (
            <Field
              required={stored.base_url_mode === "required"}
              label={stored.base_url_mode === "required" ? t("fields.base_url") : <Label text={t("fields.base_url")} optional={t("optional")} />}
              helper={t(`helpers.${p === "openai" ? "openai" : "local"}.base_url`)}
              error={err("base_url")}
            >
              <Input
                type="url"
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                maxLength={300}
                placeholder={p === "openai" ? "https://api.openai.com/v1" : "https://ai.example.com"}
                value={form.base_url}
                onChange={(e) => set("base_url", e.target.value)}
              />
            </Field>
          )}

          <Field
            required={stored.api_key_required}
            label={stored.api_key_required ? t("fields.api_key") : <Label text={t("fields.api_key")} optional={t("optional")} />}
            helper={
              stored.has_api_key
                ? t.rich("helpers.keyStored", { hint: stored.key_hint || "••••", b: (c) => <bdi dir="ltr">{c}</bdi> })
                : t("helpers.keyNew")
            }
            error={err("api_key")}
          >
            <Input
              type="password"
              dir="ltr"
              autoComplete="new-password"
              spellCheck={false}
              maxLength={500}
              placeholder={stored.has_api_key ? `••••••••${stored.key_hint}` : undefined}
              value={form.api_key}
              onChange={(e) => set("api_key", e.target.value)}
            />
          </Field>
          {!stored.api_key_required && stored.has_api_key && !form.api_key && (
            <Checkbox label={t("removeKey")} checked={form.remove_api_key} onChange={(e) => set("remove_api_key", e.target.checked)} />
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <Field required label={t("fields.model")} helper={t("helpers.model")} error={err("model")} className="min-w-0 flex-1">
              {list && !typing ? (
                <Combobox options={options} value={form.model || null} onChange={(v) => v && set("model", v)} emptyText={t("model.none")} />
              ) : (
                <Input dir="ltr" autoComplete="off" spellCheck={false} maxLength={120} value={form.model} onChange={(e) => set("model", e.target.value)} />
              )}
            </Field>
            <div className="flex gap-2 sm:pb-6">
              {list && (
                <Button variant="ghost" onClick={() => setTyping((v) => !v)}>
                  {typing ? t("model.choose") : t("model.type")}
                </Button>
              )}
              {!list && (
                <Button variant="secondary" icon={<RefreshCw aria-hidden className="size-4" />} loading={models.isPending} onClick={loadModels}>
                  {t("model.load")}
                </Button>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {modelName("vision_model")}
            {form.api_format === "openai" && modelName("transcription_model")}
            {modelName("embedding_model")}
            {accepts("timeout_s") && (
              <Field label={<Label text={t("fields.timeout_s")} optional={t("optional")} />} helper={t("helpers.timeout_s")} error={err("options.timeout_s")}>
                <Input dir="ltr" inputMode="numeric" autoComplete="off" maxLength={3} value={form.timeout_s} onChange={(e) => set("timeout_s", e.target.value)} />
              </Field>
            )}
            {accepts("effort") && (
              <Field label={<Label text={t("fields.effort")} optional={t("optional")} />} helper={t("helpers.effort")} error={err("options.effort")}>
                <Select
                  value={form.effort}
                  onValueChange={(v) => set("effort", v as ProviderForm["effort"])}
                  options={(["default", "low", "medium", "high"] as const).map((v) => ({ value: v, label: t(`efforts.${v}`) }))}
                />
              </Field>
            )}
          </div>

          <div className="rounded-card border border-default p-3">
            <h3 className="text-sm font-semibold text-default">{t("can.title")}</h3>
            <ul className="mt-2 space-y-1.5 text-sm">
              <Ability ok text={t("can.chat")} />
              <Ability ok={can.vision} text={t("can.photos")} note={can.vision ? undefined : t("can.photosMissing")} />
              <Ability ok={can.transcription} text={t("can.voice")} note={can.transcription ? undefined : t(form.platform_for_missing ? "can.viaPlatform" : "can.voiceMissing")} />
              <Ability ok={can.embeddings} text={t("can.knowledge")} note={can.embeddings ? undefined : t(form.platform_for_missing ? "can.viaPlatform" : "can.knowledgeMissing")} />
            </ul>
            {lacksSome && (
              <div className="mt-2 border-t border-default pt-2">
                <Switch label={t("can.allow")} description={t("can.allowBody")} checked={form.platform_for_missing} onCheckedChange={(v) => set("platform_for_missing", v)} />
              </div>
            )}
          </div>

          <div aria-live="polite">
            {notice && (
              <Alert tone={notice.ok ? "success" : "danger"} title={notice.ok ? t("test.ok") : t("test.failed")}>
                {notice.ok ? (
                  t(stored.is_active && !dirty ? "test.okActive" : "test.okBody")
                ) : (
                  <>
                    {t(`codes.${notice.code}`)} {notice.notSaved && t("save.nothingSaved")}
                  </>
                )}
              </Alert>
            )}
          </div>

          {(stored.last_tested_at || stored.usage.calls > 0) && (
            <p className="text-[13px] text-muted">
              {stored.last_success_at && t("lastSuccess", { time: formatDateTime(stored.last_success_at, { locale, timeZone }) })}{" "}
              {stored.usage.calls > 0 &&
                t("usage", {
                  calls: formatNumber(stored.usage.calls, { locale }),
                  tokens: formatNumber(stored.usage.tokens_in + stored.usage.tokens_out, { locale }),
                })}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2 border-t border-default px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center">
          {stored.updated_at && !stored.is_active && (
            <Button variant="ghost" disabled={busy} onClick={() => setAsking("remove")}>
              {t("remove.button")}
            </Button>
          )}
          <span className="hidden flex-1 sm:block" />
          <Button variant="secondary" loading={test.isPending} disabled={busy} onClick={runTest}>
            {t("test.button")}
          </Button>
          <Button type="submit" variant={stored.is_active ? "primary" : "secondary"} loading={save.isPending && !save.variables?.activate} disabled={!dirty || busy}>
            {stored.is_active ? t("save.tested") : t("save.button")}
          </Button>
          {!stored.is_active && (
            <Button loading={save.isPending && save.variables?.activate} disabled={busy} onClick={() => complete() && setAsking("use")}>
              {t("save.use", { name })}
            </Button>
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={asking === "use"}
        onOpenChange={(o) => !o && setAsking(null)}
        title={t("confirmUse.title", { name })}
        description={t("confirmUse.body", { name })}
        confirmLabel={t("save.use", { name })}
        onConfirm={() => runSave(true)}
      />
      <ConfirmDialog
        open={asking === "remove"}
        onOpenChange={(o) => !o && setAsking(null)}
        destructive
        title={t("remove.title", { name })}
        description={t("remove.body")}
        confirmLabel={t("remove.confirm")}
        onConfirm={async () => {
          await remove.mutateAsync(p);
          onSaved();
          setNotice(null);
          toast({ tone: "success", title: t("remove.done", { name }) });
        }}
      />
    </form>
  );
}

function Label({ text, optional }: { text: string; optional: string }) {
  return (
    <>
      {text} <span className="font-normal text-muted">({optional})</span>
    </>
  );
}

function Ability({ ok, text, note }: { ok: boolean; text: string; note?: ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      {ok ? <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success-fg" /> : <Minus aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />}
      <span className={ok ? "text-default" : "text-muted"}>
        {text}
        {note && <span className="block text-[13px]">{note}</span>}
      </span>
    </li>
  );
}
