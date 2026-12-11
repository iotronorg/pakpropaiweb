"use client";

/**
 * SCR-ORG-107 API keys (FE-ORG-P3) at /w/[orgId]/settings/api-keys: keys for the organization's own
 * systems (a CRM, a website) to read its leads and read or add listings through `/api/v1/external/*`.
 * Owners and org admins (`api_keys.manage`). A new key's token is shown once, in a dialog that must be
 * closed on purpose; revoking cannot be undone.
 */
import { Copy, KeyRound, Lock, Plus, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Choice";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDateTime, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { KEY_NAME_MAX, KEY_SCOPES, keyState, useApiKeys, useCreateApiKey, useRevokeApiKey, type ApiKeyCreated, type ApiKeyList } from "./org-tools-api";
import { SettingsHeader, SettingsLayout } from "./parts";

const STATE_TONES = { active: "success", expired: "warning", revoked: "neutral" } as const;
/** "leads:read" → "leads_read" (message keys). */
const scopeKey = (s: string) => s.replace(/:/g, "_");

export function ApiKeysPage({ orgId }: { orgId: string }) {
  const t = useTranslations("orgTools.apiKeys");
  const allowed = useCapabilities().has("api_keys.manage");
  return (
    <SettingsLayout>
      <SettingsHeader orgId={orgId} icon={<KeyRound />} title={t("title")} subtitle={t("subtitle")} />
      {allowed ? <KeysScreen orgId={orgId} /> : <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} />}
    </SettingsLayout>
  );
}

function KeysScreen({ orgId }: { orgId: string }) {
  const t = useTranslations("orgTools.apiKeys");
  const q = useApiKeys(orgId);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<ApiKeyCreated | null>(null);

  return (
    <>
      <Card>
        <CardHeader
          level={2}
          title={t("list.title")}
          description={t("list.body")}
          actions={
            <Button icon={<Plus aria-hidden className="size-4" />} onClick={() => setCreating(true)}>
              {t("create")}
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
        ) : q.data.length === 0 ? (
          <div className="p-4">
            <EmptyState icon={<KeyRound />} title={t("empty.title")} description={t("empty.body")} />
          </div>
        ) : (
          <ul className="divide-y divide-[var(--ds-border-default)]">
            {q.data.map((k) => (
              <KeyRow key={k.id} orgId={orgId} apiKey={k} />
            ))}
          </ul>
        )}
      </Card>
      <CreateKeyDialog
        orgId={orgId}
        open={creating}
        onOpenChange={setCreating}
        onCreated={(k) => {
          setCreating(false);
          setCreated(k);
        }}
      />
      <TokenDialog created={created} onClose={() => setCreated(null)} />
    </>
  );
}

function KeyRow({ orgId, apiKey }: { orgId: string; apiKey: ApiKeyList }) {
  const t = useTranslations("orgTools.apiKeys");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const revoke = useRevokeApiKey(orgId);
  const [confirm, setConfirm] = useState(false);
  const state = keyState(apiKey);
  const date = (v: string | null) => formatDateTime(v, { locale, timeZone });

  return (
    <li className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 flex-1 space-y-1">
        <p className="flex flex-wrap items-center gap-2 font-medium text-default">
          <span className="break-words">{apiKey.name}</span>
          <StatusBadge tone={STATE_TONES[state]} label={t(`state.${state}`)} />
        </p>
        <p className="font-mono text-xs text-muted" dir="ltr">
          {apiKey.key_prefix}
        </p>
        <p className="text-xs text-muted">{apiKey.scopes.map((s) => (t.has(`scopes.${scopeKey(s)}.label`) ? t(`scopes.${scopeKey(s)}.label`) : s)).join(" · ")}</p>
        <p className="text-xs text-muted">
          {t("created", { date: date(apiKey.created_at) })}
          {" · "}
          {apiKey.last_used_at ? t("lastUsed", { date: date(apiKey.last_used_at) }) : t("neverUsed")}
          {apiKey.expires_at && ` · ${t("expires", { date: date(apiKey.expires_at) })}`}
        </p>
      </div>
      {apiKey.is_active && (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          icon={<Trash2 aria-hidden className="size-4" />}
          aria-label={t("revokeLabel", { name: apiKey.name })}
          onClick={() => setConfirm(true)}
        >
          {t("revoke")}
        </Button>
      )}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t("revokeConfirm.title", { name: apiKey.name })}
        description={t("revokeConfirm.body")}
        confirmLabel={t("revoke")}
        destructive
        onConfirm={() =>
          revoke.mutateAsync(apiKey.id).then(
            () => toast({ tone: "success", title: t("revoked", { name: apiKey.name }) }),
            (e) => toast({ tone: "error", title: t("revokeFailed"), description: errorMessage(e) }),
          )
        }
      />
    </li>
  );
}

/** Tomorrow at the earliest, as the date input wants it (yyyy-mm-dd, local day). */
function tomorrow(): string {
  const d = new Date(Date.now() + 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function CreateKeyDialog({ orgId, open, onOpenChange, onCreated }: { orgId: string; open: boolean; onOpenChange: (o: boolean) => void; onCreated: (k: ApiKeyCreated) => void }) {
  const t = useTranslations("orgTools.apiKeys");
  const errorMessage = useErrorMessage();
  const create = useCreateApiKey(orgId);
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<string[]>(["leads:read"]);
  const [expires, setExpires] = useState("");
  const [tried, setTried] = useState(false);
  const min = tomorrow();
  const nameError = tried && !name.trim() ? t("form.nameRequired") : undefined;
  const scopeError = tried && scopes.length === 0 ? t("form.scopeRequired") : undefined;
  const expiresError = tried && expires && expires < min ? t("form.expiresFuture") : undefined;

  function reset(o: boolean) {
    if (!o) {
      setName("");
      setScopes(["leads:read"]);
      setExpires("");
      setTried(false);
      create.reset();
    }
    onOpenChange(o);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!name.trim() || scopes.length === 0 || (expires && expires < min)) return;
    // The key stops working at the end of the chosen day, in the browser's time zone.
    const expiresAt = expires ? new Date(`${expires}T23:59:59`).toISOString() : null;
    create.mutate({ name, scopes, expiresAt }, { onSuccess: (k) => { reset(false); onCreated(k); } });
  }

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogContent
        title={t("form.title")}
        description={t("form.body")}
        footer={
          <>
            <Button variant="secondary" onClick={() => reset(false)}>
              {t("form.cancel")}
            </Button>
            <Button type="submit" form="api-key-form" loading={create.isPending}>
              {t("form.submit")}
            </Button>
          </>
        }
      >
        <form id="api-key-form" onSubmit={submit} className="space-y-4" noValidate>
          {create.error && (
            <Alert tone="danger" title={t("form.failed")}>
              {errorMessage(create.error)}
            </Alert>
          )}
          <Field label={t("form.name")} helper={t("form.nameHelp")} error={nameError} required>
            <Input value={name} maxLength={KEY_NAME_MAX} onChange={(e) => setName(e.target.value)} autoComplete="off" />
          </Field>
          <Field group label={t("form.scopes")} error={scopeError} required>
            <div className="space-y-2">
              {KEY_SCOPES.map((s) => (
                <Checkbox
                  key={s}
                  label={t(`scopes.${scopeKey(s)}.label`)}
                  description={t(`scopes.${scopeKey(s)}.body`)}
                  checked={scopes.includes(s)}
                  onChange={(e) => setScopes((cur) => (e.target.checked ? [...cur, s] : cur.filter((x) => x !== s)))}
                />
              ))}
            </div>
          </Field>
          <Field label={t("form.expires")} helper={t("form.expiresHelp")} error={expiresError}>
            <Input type="date" min={min} value={expires} onChange={(e) => setExpires(e.target.value)} className="max-w-xs" />
          </Field>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The new token, once. Closing asks nothing more: the warning says it cannot be shown again. */
function TokenDialog({ created, onClose }: { created: ApiKeyCreated | null; onClose: () => void }) {
  const t = useTranslations("orgTools.apiKeys");
  const toast = useToast();
  return (
    <Dialog open={!!created} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={t("token.title", { name: created?.name ?? "" })}
        description={t("token.body")}
        footer={<Button onClick={onClose}>{t("token.done")}</Button>}
      >
        <Alert tone="warning" title={t("token.once")} />
        <div className="mt-3 flex items-center gap-2">
          <Input readOnly dir="ltr" aria-label={t("token.label")} value={created?.token ?? ""} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
          <Button
            variant="secondary"
            size="sm"
            aria-label={t("token.copy")}
            onClick={() =>
              navigator.clipboard
                ?.writeText(created?.token ?? "")
                .then(() => toast({ tone: "success", title: t("token.copied") }))
                .catch(() => toast({ tone: "error", title: t("token.copyFailed") }))
            }
          >
            <Copy aria-hidden className="size-4" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
