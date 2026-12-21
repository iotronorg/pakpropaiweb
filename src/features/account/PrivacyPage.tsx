"use client";

/**
 * SCR-ACC-009 Privacy & data (FE-ACC-001) at /account/privacy: choices, what the AI remembers, a copy of your data,
 * deleting the account. See privacy-api.ts for the backend rules and the endpoint left out on purpose.
 */
import { Download, Lock, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Choice";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Alert, Card, CardHeader, IconButton } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { logout } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatArea, formatDateTime, formatMoney, formatNumber, type AppLocale } from "@/lib/format";
import { sessionClosed } from "@/lib/session/expiry";
import { useSession } from "@/lib/session/use-session";
import {
  CONSENT_PURPOSES, deleteBlock, deleteMyAccount, exportState, requestExport, useConsents, useExports, useForget, useMemory, useSetConsent, useSetMemory,
  type MemoryItem,
} from "./privacy-api";

const linkClass = "text-sm font-medium underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

export function PrivacyPage() {
  const t = useTranslations("accountPrivacy");
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
          <Lock aria-hidden className="size-6 text-muted" />
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </header>
      <ConsentCard />
      <MemoryCard />
      <ExportCard />
      <DeleteCard />
    </div>
  );
}

/* ── Choices ──────────────────────────────────────────────────────────────── */

function ConsentCard() {
  const errorMessage = useErrorMessage();
  const t = useTranslations("accountPrivacy.choices");
  const q = useConsents();
  const set = useSetConsent();
  const toast = useToast();
  return (
    <Card>
      <CardHeader title={t("title")} description={t("body")} level={2} />
      <div className="space-y-3 px-4 py-3">
        {q.isPending ? (
          <Skeleton className="h-32 w-full" />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : (
          CONSENT_PURPOSES.map((purpose) => {
            const row = q.data.find((r) => r.purpose === purpose && r.editable);
            return row ? (
              <Switch
                key={purpose}
                label={t(`${purpose}.label`)}
                description={t(`${purpose}.body`)}
                checked={row.is_active}
                disabled={set.isPending}
                onCheckedChange={(on) =>
                  set.mutate({ purpose, on }, { onError: (e) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) }) })
                }
              />
            ) : null;
          })
        )}
      </div>
    </Card>
  );
}

/* ── AI memory ────────────────────────────────────────────────────────────── */

const humanize = (v: string) => v.replace(/_/g, " ");

/** One remembered value as text. Unknown shapes get a neutral "Saved" rather than raw JSON. */
function useMemoryValue() {
  const t = useTranslations("accountPrivacy.memory");
  const tl = useTranslations("listings");
  const locale = useLocale() as AppLocale;

  return ({ key, value }: MemoryItem): string => {
    if (typeof value === "boolean") return value ? t("yes") : t("no");
    if (Array.isArray(value)) return value.map((v) => humanize(String(v))).join(", ");
    if (typeof value === "string") {
      if (key === "purpose" && tl.has(`purpose.${value}`)) return tl(`purpose.${value}`);
      if (key === "category" && tl.has(`category.${value}`)) return tl(`category.${value}`);
      return t.has(`values.${value}`) ? t(`values.${value}`) : humanize(value);
    }
    const o = (value ?? {}) as { min?: number; max?: number; currency?: string; period?: string; unit?: string; location_ids?: unknown[] };
    if (Array.isArray(o.location_ids)) return t("places", { count: o.location_ids.length });
    const one = (n: number) =>
      key === "price" && o.currency
        ? formatMoney(n, o.currency, { locale, period: o.period === "month" || o.period === "year" ? o.period : undefined })
        : key === "size" && o.unit
          ? formatArea(n, o.unit, { locale })
          : formatNumber(n, { locale });
    if (o.min != null && o.max != null) return o.min === o.max ? one(o.min) : t("range", { min: one(o.min), max: one(o.max) });
    if (o.min != null) return t("atLeast", { value: one(o.min) });
    if (o.max != null) return t("upTo", { value: one(o.max) });
    return t("saved");
  };
}

function MemoryCard() {
  const errorMessage = useErrorMessage();
  const t = useTranslations("accountPrivacy.memory");
  const q = useMemory();
  const setMemory = useSetMemory();
  const forget = useForget();
  const toast = useToast();
  const show = useMemoryValue();
  const [confirm, setConfirm] = useState<"off" | "all" | null>(null);
  const failed = (e: unknown) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) });
  const label = (key: string) => (t.has(`keys.${key}`) ? t(`keys.${key}`) : humanize(key));

  return (
    <Card>
      <CardHeader title={t("title")} description={t("body")} level={2} />
      <div className="space-y-3 px-4 py-3">
        {q.isPending ? (
          <Skeleton className="h-12 w-full" />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : (
          <>
            <Switch
              label={t("switch")}
              description={t("switchHelp")}
              checked={q.data.consent}
              disabled={setMemory.isPending}
              onCheckedChange={(on) => (on ? setMemory.mutate(true, { onError: failed }) : setConfirm("off"))}
            />
            {q.data.consent && q.data.items.length === 0 && <p className="text-sm text-muted">{t("empty")}</p>}
            {q.data.items.length > 0 && (
              <>
                <ul className="divide-y divide-[var(--ds-border-default)]" aria-label={t("listLabel")}>
                  {q.data.items.map((i) => (
                    <li key={i.id} className="flex items-center gap-3 py-2">
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="text-default">
                          {label(i.key)}: <bdi className="font-medium">{show(i)}</bdi>
                        </p>
                        <p className="text-[13px] text-muted">
                          <bdi>{i.market}</bdi> · {t(i.source === "stated" ? "stated" : "inferred")}
                        </p>
                      </div>
                      <IconButton
                        aria-label={t("forgetOne", { item: label(i.key) })}
                        disabled={forget.isPending}
                        onClick={() => forget.mutate(i.id, { onError: failed })}
                      >
                        <Trash2 aria-hidden />
                      </IconButton>
                    </li>
                  ))}
                </ul>
                <Button variant="secondary" size="sm" onClick={() => setConfirm("all")}>
                  {t("forgetAll")}
                </Button>
              </>
            )}
          </>
        )}
      </div>
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={t(confirm === "all" ? "allTitle" : "offTitle")}
        description={t(confirm === "all" ? "allBody" : "offBody")}
        confirmLabel={t(confirm === "all" ? "forgetAll" : "offConfirm")}
        cancelLabel={t("cancel")}
        destructive
        onConfirm={() => (confirm === "all" ? forget.mutateAsync(undefined) : setMemory.mutateAsync(false))}
      />
    </Card>
  );
}

/* ── Data export ──────────────────────────────────────────────────────────── */

function ExportCard() {
  const errorMessage = useErrorMessage();
  const t = useTranslations("accountPrivacy.export");
  const router = useRouter();
  const toast = useToast();
  const { data: session } = useSession();
  const [busy, setBusy] = useState(false);
  const locale = useLocale() as AppLocale;
  const q = useExports();

  async function start() {
    setBusy(true);
    try {
      const id = await requestExport();
      router.push(`/account/privacy/exports/${id}`);
    } catch (e) {
      toast({ tone: "error", title: t("failed"), description: errorMessage(e) });
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader title={t("title")} description={t("body")} level={2} />
      <div className="space-y-3 px-4 py-3">
        <Button variant="secondary" icon={<Download aria-hidden className="size-4" />} loading={busy} onClick={() => void start()}>
          {t("request")}
        </Button>
        {q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : q.data && q.data.length > 0 ? (
          <ul className="divide-y divide-[var(--ds-border-default)]" aria-label={t("listLabel")}>
            {q.data.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-3 py-2 text-sm">
                <Link href={`/account/privacy/exports/${e.id}`} className={linkClass}>
                  {t("requestedAt", { date: formatDateTime(e.requested_at, { locale, timeZone: session?.timeZone ?? undefined }) })}
                </Link>
                <span className="text-muted">{t(`states.${exportState(e)}`)}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Card>
  );
}

/* ── Delete account ───────────────────────────────────────────────────────── */

function DeleteCard() {
  const t = useTranslations("accountPrivacy.delete");
  const router = useRouter();
  const { data: session } = useSession();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const owned = session?.memberships.filter((m) => m.role === "owner" && !m.organization.isSuspended) ?? [];
  const staff = session?.user.accountType === "admin";

  async function remove() {
    if (typed.trim().toLowerCase() !== t("word").toLowerCase()) throw new Error(t("typeError", { word: t("word") }));
    try {
      await deleteMyAccount();
    } catch (e) {
      const api = toApiError(e);
      const block = api.status === 409 ? deleteBlock(api.code) : null;
      throw block ? new Error(t(`blocked.${block}`)) : e;
    }
    sessionClosed();
    // The answer already cleared the cookies (FBG-085); this is for anything left, and may be refused.
    await logout().catch(() => undefined);
    // The next page clears this tab's data: doing it here would make the account shell refetch the session.
    router.replace("/login/account-deleted");
  }

  return (
    <Card>
      <CardHeader title={t("title")} description={t("body")} level={2} />
      <div className="space-y-3 px-4 py-3">
        <ul className="list-disc space-y-1 ps-5 text-sm text-default">
          <li>{t("points.access")}</li>
          <li>{t("points.data")}</li>
          <li>{t("points.kept")}</li>
        </ul>
        {staff ? (
          <Alert tone="info" title={t("blockedTitle")}>{t("blocked.staff")}</Alert>
        ) : owned.length > 0 ? (
          <Alert tone="info" title={t("blockedTitle")}>
            {t("blocked.owner")}
            <ul className="mt-1">
              {owned.map((m) => (
                <li key={m.organization.id}>
                  <Link href={`/w/${m.organization.id}/team`} className={linkClass}>
                    {t("openTeam", { org: m.organization.name })}
                  </Link>
                </li>
              ))}
            </ul>
          </Alert>
        ) : (
          <Button variant="danger" onClick={() => setOpen(true)}>
            {t("button")}
          </Button>
        )}
      </div>
      <ConfirmDialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) setTyped("");
        }}
        title={t("confirmTitle")}
        description={t("confirmBody", { phone: `⁨${session?.user.phone ?? ""}⁩` })}
        confirmLabel={t("confirm")}
        cancelLabel={t("cancel")}
        destructive
        onConfirm={remove}
      >
        <Field label={t("typeLabel", { word: t("word") })}>
          <Input autoComplete="off" autoCapitalize="none" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} />
        </Field>
      </ConfirmDialog>
    </Card>
  );
}
