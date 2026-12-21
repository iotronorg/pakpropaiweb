"use client";

/**
 * SCR-ADM-015 fraud signals, SCR-ADM-016 blacklist and SCR-ADM-017 flagged accounts (FE-ADMIN-004,
 * `admin.fraud`: super, ops and compliance admins). Replaces the legacy `/admin/fraud` tabs.
 *
 * Signals: seven platform counts, the newest 100 alerts (scanned documents, verification requests with
 * fraud flags, high-risk listings) each opening its request or listing when there is a console page for
 * it and the role may open it, and the fraud check (blacklist first, then the AI). Blacklist: words,
 * phrases (up to six words), phone or ID numbers that make a fraud check answer "high risk"; add with a
 * reason and an expiry (audited, FBG-110),
 * remove after confirming. Flagged accounts: phones behind suspicious documents or heavy WhatsApp use.
 * Alerts and the fixed fraud-check answers are said from the backend's codes; the AI's words come in the reader's language (FBG-165).
 */
import type { ColumnDef } from "@tanstack/react-table";
import { FileText, Home, SearchCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { ownMessage, toApiError } from "@/lib/api/errors";
import { formatDate, formatNumber, formatPhone, formatRelative, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import {
  MAX_QUERY,
  MAX_TOKEN,
  MAX_WORDS,
  TTL_CHOICES,
  blacklistRefusalField,
  normaliseToken,
  useAddToBlacklist,
  useBlacklist,
  useFlaggedUsers,
  useFraudAlerts,
  useFraudCheck,
  useFraudStats,
  useRemoveFromBlacklist,
  type FlaggedUser,
  type FraudAlert,
  type FraudBlacklistEntry,
  type FraudCheckResult,
} from "./fraud-api";
import { MAX_REASON } from "./users-api";
import { keepFocusInStrip } from "@/lib/scroll";
import { marketName } from "@/lib/market/api";
import { useMarketOptions } from "./ai-api";
import { useDocType } from "./DocumentsPages";

const RISK_TONE: Record<string, Tone> = { high: "danger", medium: "warning", low: "neutral" };

function RiskBadge({ level }: { level: string }) {
  const t = useTranslations("admin.fraud.risk");
  const l = level.toLowerCase();
  return <StatusBadge tone={RISK_TONE[l] ?? "neutral"} label={t.has(l) ? t(l as "high") : level} />;
}

const looksLikePhone = (v: string) => /^\+?[0-9][0-9\s-]{6,}$/.test(v.trim());

/** A phone or other short value from the backend, left-to-right when it is a number. */
function Phone({ value }: { value?: string | null }) {
  if (!value) return <span className="text-subtle">—</span>;
  return looksLikePhone(value) ? <span dir="ltr">{formatPhone(value)}</span> : <bdi>{value}</bdi>;
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-card border border-default bg-surface px-4 py-3 text-sm text-default">
      {children}
    </p>
  );
}

/** Signals · Blacklist · Flagged accounts. */
function FraudNav() {
  const t = useTranslations("admin.fraud.nav");
  const pathname = usePathname();
  const items = [
    { href: "/admin/fraud", key: "signals", active: pathname === "/admin/fraud" },
    { href: "/admin/fraud/blacklist", key: "blacklist", active: pathname.startsWith("/admin/fraud/blacklist") },
    { href: "/admin/fraud/users", key: "users", active: pathname.startsWith("/admin/fraud/users") },
  ] as const;
  return (
    <nav aria-label={t("label")} className="-mb-px flex gap-1 overflow-x-auto border-b border-default" onFocus={keepFocusInStrip}>
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          aria-current={i.active ? "page" : undefined}
          className={cn(
            "whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
            i.active ? "border-brand-solid text-default" : "border-transparent text-muted hover:text-default",
          )}
        >
          {t(i.key)}
        </Link>
      ))}
    </nav>
  );
}

function Header({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-default">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>
      <FraudNav />
    </div>
  );
}

/* ── SCR-ADM-015 Signals ──────────────────────────────────────────────────── */

export function FraudPage() {
  const t = useTranslations("admin.fraud");
  const locale = useLocale() as AppLocale;
  const stats = useFraudStats();
  const n = (v: number) => formatNumber(v, { locale });
  const tiles: Array<[string, keyof NonNullable<typeof stats.data>, string?]> = [
    [t("stats.alerts7d"), "alerts_last_7_days", t("stats.alerts7dHint")],
    [t("stats.suspiciousScans"), "suspicious_scans"],
    [t("stats.redFlagScans"), "red_flag_scans"],
    [t("stats.fraudVerifications"), "fraud_verifications"],
    [t("stats.highRisk"), "high_risk_properties"],
    [t("stats.disputed"), "disputed_properties"],
    [t("stats.blacklist"), "blacklisted_tokens"],
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")} />

      <section aria-label={t("stats.label")}>
        {stats.isError ? (
          <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />
        ) : (
          <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {tiles.map(([label, key, hint]) => (
              <li key={key}>
                <StatTile
                  label={label}
                  loading={stats.isPending}
                  value={stats.data ? n(stats.data[key]) : ""}
                  hint={hint}
                  className={cn("h-full", key === "alerts_last_7_days" && (stats.data?.alerts_last_7_days ?? 0) > 0 && "border-warning-border")}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="fraud-alerts" className="space-y-3 lg:col-span-2">
          <h2 id="fraud-alerts" className="text-lg font-semibold text-default">
            {t("alerts.title")}
          </h2>
          <Alerts />
        </section>
        <section aria-labelledby="fraud-check" className="space-y-3">
          <h2 id="fraud-check" className="text-lg font-semibold text-default">
            {t("check.title")}
          </h2>
          <FraudCheck />
        </section>
      </div>
    </div>
  );
}

const TYPE_ICON = { document_scan: FileText, verification: SearchCheck, property: Home } as const;

/** What an alert says, in the reader's language; the backend's English sentence when its code is unknown. */
function useAlertText() {
  const t = useTranslations("admin.fraud.alerts.detail");
  const locale = useLocale() as AppLocale;
  const docType = useDocType();
  return (a: FraudAlert): string => {
    const flags = (a.flags ?? []).map((f) => f.replace(/_/g, " "));
    const shown = flags.slice(0, 3).join(t("separator")) + (flags.length > 3 ? t("more", { count: formatNumber(flags.length - 3, { locale }) }) : "");
    if (a.code === "document_flags") return t("document", { type: docType(a.document_type), flags: shown || "—" });
    if (a.code === "verification_flags") return t("verification", { flags: shown || "—" });
    if (a.code === "high_risk_listing") return a.ai_score == null ? t("listingUnscored") : t("listing", { score: formatNumber(a.ai_score, { locale }) });
    return a.detail;
  };
}

function Alerts() {
  const t = useTranslations("admin.fraud.alerts");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const alerts = useFraudAlerts();
  const say = useAlertText();
  const canVerification = useCan("admin.verification");
  const canListings = useCan("admin.listings.lifecycle");

  const hrefOf = (a: FraudAlert): string | null => {
    if (a.type === "verification" && canVerification) return `/admin/verification/${encodeURIComponent(a.id)}`;
    if (a.type === "property" && canListings) return `/admin/properties/${encodeURIComponent(a.id)}`;
    if (a.type === "document_scan" && canVerification && /^\d+$/.test(a.id)) return `/admin/verification/documents/${a.id}`;
    return null;
  };

  if (alerts.isPending) return <Skeleton className="h-48 w-full" />;
  if (alerts.isError) return <ErrorState error={alerts.error} onRetry={() => void alerts.refetch()} />;
  if (alerts.data.length === 0)
    return (
      <Card>
        <EmptyState title={t("empty")} description={t("emptyHelp")} />
      </Card>
    );

  return (
    <Card className="divide-y divide-default p-0">
      <ul className="divide-y divide-default">
        {alerts.data.map((a) => {
          const Icon = TYPE_ICON[a.type as keyof typeof TYPE_ICON] ?? FileText;
          const href = hrefOf(a);
          const title = <bdi className="font-medium text-default">{a.owner || t(`type.${a.type}` as "type.property")}</bdi>;
          return (
            <li key={`${a.type}-${a.id}`} className="flex gap-3 px-4 py-3">
              <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {href ? (
                    <Link href={href} className="hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                      {title}
                    </Link>
                  ) : (
                    title
                  )}
                  <RiskBadge level={a.severity} />
                </div>
                <p dir="auto" className="break-words text-sm text-default">
                  {say(a)}
                </p>
                <p className="text-xs text-muted">
                  {t(`type.${a.type}` as "type.property")} · <Phone value={a.phone} /> ·{" "}
                  <time dateTime={a.created_at}>{formatRelative(a.created_at, { locale, timeZone })}</time>
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      {alerts.data.length >= 100 && <p className="px-4 py-3 text-xs text-muted">{t("newestOnly", { count: alerts.data.length })}</p>}
    </Card>
  );
}

const ANY_MARKET = "any";

/** Also on the verification review (FE-ADMIN-013), started with what the request says. */
export function FraudCheck({ initial = "" }: { initial?: string }) {
  const t = useTranslations("admin.fraud.check");
  const tu = useTranslations("ui");
  const locale = useLocale() as AppLocale;
  const check = useFraudCheck();
  const markets = useMarketOptions();
  const [market, setMarket] = useState("");
  const [text, setText] = useState(initial.slice(0, MAX_QUERY));
  const [missing, setMissing] = useState(false);
  const [result, setResult] = useState<FraudCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const q = text.trim();
    if (!q) return setMissing(true);
    setError(null);
    check.mutate({ query: q, language: locale, market }, {
      onSuccess: setResult,
      onError: (err) => {
        setResult(null);
        const k = toApiError(err).kind;
        setError(k === "throttled" ? t("tooMany") : (ownMessage(err) ?? tu(`error.message.${k}`)));
      },
    });
  }

  return (
    <Card className="space-y-3 p-4">
      <p className="text-sm text-muted">{t("help")}</p>
      <form onSubmit={submit} noValidate className="space-y-3">
        <Field label={t("label")} error={missing ? t("required") : undefined} helper={t("helper")}>
          <Textarea dir="auto" rows={3} maxLength={MAX_QUERY} value={text} onChange={(e) => (setText(e.target.value), setMissing(false))} />
        </Field>
        {(markets.data?.length ?? 0) > 0 && (
          <Field label={t("market")} helper={t("marketHelp")}>
            <Select
              value={market || ANY_MARKET}
              onValueChange={(v) => setMarket(v === ANY_MARKET ? "" : v)}
              options={[{ value: ANY_MARKET, label: t("anyMarket") }, ...markets.data!.map((m) => ({ value: m.code, label: marketName(m.code, m.name, locale) }))]}
            />
          </Field>
        )}
        <Button type="submit" loading={check.isPending}>
          {t("run")}
        </Button>
      </form>
      {error && <Alert tone="danger" title={error} />}
      {result && <CheckResult r={result} />}
    </Card>
  );
}

function CheckResult({ r }: { r: FraudCheckResult }) {
  const t = useTranslations("admin.fraud.check");
  const source = t.has(`source.${r.source}`) ? t(`source.${r.source}` as "source.ai") : null;
  /** A fixed answer in the reader's language; the backend's own words when it has no (known) code. */
  const say = (key: string, text: string) => (t.has(key as "source.ai") ? t(key as "flag.blacklisted", { token: r.token }) : text);
  return (
    <div role="status" className="space-y-2 border-t border-default pt-3 text-sm">
      <p className="flex flex-wrap items-center gap-2">
        <span className="text-muted">{t("risk")}</span>
        <RiskBadge level={r.risk} />
        {source && <span className="text-xs text-subtle">{source}</span>}
      </p>
      {r.flags.length > 0 && (
        <ul dir="auto" className="list-disc ps-5 text-default">
          {r.flags.map((f, i) => (
            <li key={i}>{say(`flag.${r.flagCodes[i]}`, f)}</li>
          ))}
        </ul>
      )}
      {r.recommendation && (
        <p dir="auto" className="text-default">
          <span className="text-muted">{t("recommendation")} </span>
          {say(`advice.${r.recommendationCode}`, r.recommendation)}
        </p>
      )}
      {r.verifySteps.length > 0 && (
        <div>
          <p className="text-muted">{t("steps")}</p>
          <ol dir="auto" className="list-decimal ps-5 text-default">
            {r.verifySteps.map((s, i) => (
              <li key={i}>{say(`step.${r.stepCodes[i]}`, s)}</li>
            ))}
          </ol>
        </div>
      )}
      {r.source === "ai" && <p className="text-xs text-subtle">{t("aiNote")}</p>}
    </div>
  );
}

/* ── SCR-ADM-016 Blacklist ────────────────────────────────────────────────── */

export function BlacklistPage() {
  const t = useTranslations("admin.fraud.blacklist");
  const tf = useTranslations("admin.fraud");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const list = useBlacklist();
  const remove = useRemoveFromBlacklist();
  const [removing, setRemoving] = useState<FraudBlacklistEntry | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const columns = useMemo<ColumnDef<FraudBlacklistEntry>[]>(
    () => [
      {
        id: "token",
        header: t("col.token"),
        enableSorting: false,
        cell: ({ row }) => (
          <span dir="auto" className="break-all font-mono text-sm text-default">
            {row.original.token}
          </span>
        ),
      },
      {
        id: "reason",
        header: t("col.reason"),
        enableSorting: false,
        cell: ({ row }) => (row.original.reason ? <span dir="auto" className="text-sm text-default">{row.original.reason}</span> : <span className="text-sm text-subtle">—</span>),
      },
      {
        id: "by",
        header: t("col.addedBy"),
        enableSorting: false,
        cell: ({ row }) => <span className="text-sm text-muted">{row.original.added_by === "system" ? t("system") : <Phone value={row.original.added_by} />}</span>,
      },
      {
        id: "expires",
        header: t("col.expires"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-muted">{row.original.expires_at ? formatDate(row.original.expires_at, { locale, timeZone }) : t("never")}</span>
        ),
      },
      {
        id: "added",
        header: t("col.added"),
        enableSorting: false,
        cell: ({ row }) => <span className="text-sm text-muted">{formatRelative(row.original.created_at, { locale, timeZone })}</span>,
      },
      {
        id: "actions",
        header: () => <span className="sr-only">{t("col.actions")}</span>,
        enableSorting: false,
        cell: ({ row }) => (
          <Button size="sm" variant="secondary" onClick={() => setRemoving(row.original)} aria-label={t("removeNamed", { token: row.original.token })}>
            {t("remove")}
          </Button>
        ),
      },
    ],
    [t, locale, timeZone],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={tf("title")} subtitle={tf("subtitle")} />
      <AddEntry onDone={setNotice} />
      {notice && <Notice>{notice}</Notice>}
      <section aria-labelledby="blacklist-entries" className="space-y-3">
        <h2 id="blacklist-entries" className="text-lg font-semibold text-default">
          {t("title")}
        </h2>
        {list.data && (
          <p className="text-sm text-muted" aria-live="polite">
            {t("count", { count: list.data.length, shown: formatNumber(list.data.length, { locale }) })}
          </p>
        )}
        <DataTable
          caption={t("title")}
          data={list.data ?? []}
          columns={columns}
          getRowId={(e) => String(e.id)}
          loading={list.isPending}
          error={list.error}
          onRetry={() => void list.refetch()}
          empty={<EmptyState title={t("empty")} description={t("emptyHelp")} />}
          renderCard={(e) => (
            <div className="space-y-1">
              <div className="flex items-start justify-between gap-2">
                <span dir="auto" className="break-all font-mono text-sm font-medium text-default">
                  {e.token}
                </span>
                <Button size="sm" variant="secondary" onClick={() => setRemoving(e)} aria-label={t("removeNamed", { token: e.token })}>
                  {t("remove")}
                </Button>
              </div>
              {e.reason && (
                <p dir="auto" className="text-sm text-default">
                  {e.reason}
                </p>
              )}
              <p className="text-xs text-subtle">
                {e.expires_at ? t("expiresOn", { date: formatDate(e.expires_at, { locale, timeZone }) }) : t("never")} · {formatRelative(e.created_at, { locale, timeZone })}
              </p>
            </div>
          )}
        />
      </section>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={t("removeTitle", { token: removing?.token ?? "" })}
        description={t("removeBody")}
        confirmLabel={t("remove")}
        destructive
        onConfirm={async () => {
          if (!removing) return;
          try {
            await remove.mutateAsync(removing.id);
          } catch (e) {
            // Removed elsewhere in the meantime: the list is fresh again, nothing left to do.
            if (toApiError(e).status !== 404) throw e;
          }
          setNotice(t("removed", { token: removing.token }));
        }}
      />
    </div>
  );
}

function AddEntry({ onDone }: { onDone: (message: string) => void }) {
  const t = useTranslations("admin.fraud.blacklist.add");
  const tu = useTranslations("ui");
  const add = useAddToBlacklist();
  const [token, setToken] = useState("");
  const [reason, setReason] = useState("");
  const [ttl, setTtl] = useState("0");
  const [errors, setErrors] = useState<{ token?: string; reason?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const value = normaliseToken(token);
    const next = {
      token: !token.trim() ? t("tokenRequired") : value === null ? t("tokenTooManyWords", { max: MAX_WORDS }) : undefined,
      reason: !reason.trim() ? t("reasonRequired") : undefined,
    };
    setErrors(next);
    if (next.token || next.reason || value === null) return;
    setFailure(null);
    add.mutate(
      { token: value, reason: reason.trim(), ttlDays: Number(ttl) },
      {
        onSuccess: (r) => {
          setToken("");
          setReason("");
          setTtl("0");
          onDone(r.created ? t("added", { token: r.token }) : t("updated", { token: r.token }));
        },
        onError: (err) => {
          // The backend's own checks (FBG-110) go under their field, in the page language.
          const field = blacklistRefusalField(toApiError(err).code);
          if (field === "token") return setErrors({ token: t("tokenTooManyWords", { max: MAX_WORDS }) });
          if (field === "reason") return setErrors({ reason: t("reasonRequired") });
          setFailure(ownMessage(err) ?? tu(`error.message.${toApiError(err).kind}`));
        },
      },
    );
  }

  return (
    <Card className="p-4">
      <form onSubmit={submit} noValidate className="space-y-3">
        <h2 className="text-lg font-semibold text-default">{t("title")}</h2>
        <p className="text-sm text-muted">{t("help")}</p>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label={t("token")} required helper={t("tokenHelp")} error={errors.token}>
            <Input dir="auto" autoComplete="off" maxLength={MAX_TOKEN} value={token} onChange={(e) => setToken(e.target.value)} />
          </Field>
          <Field label={t("expires")}>
            <Select
              value={ttl}
              onValueChange={setTtl}
              options={TTL_CHOICES.map((d) => ({ value: String(d), label: d === 0 ? t("never") : t("days", { count: d }) }))}
            />
          </Field>
        </div>
        <Field label={t("reason")} required helper={t("reasonHelp")} error={errors.reason}>
          <Textarea dir="auto" rows={2} maxLength={MAX_REASON} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        {failure && <Alert tone="danger" title={failure} />}
        <Button type="submit" loading={add.isPending}>
          {t("submit")}
        </Button>
      </form>
    </Card>
  );
}

/* ── SCR-ADM-017 Flagged accounts ─────────────────────────────────────────── */

/** The backend's two reasons in words; anything else as sent. */
function useFlagReason() {
  const t = useTranslations("admin.fraud.users.reason");
  const locale = useLocale() as AppLocale;
  return (reason: string) => {
    if (reason === "Suspicious document scan") return t("scan");
    const heavy = /^High message volume \((\d+) messages\)$/.exec(reason);
    if (heavy) return t("volume", { count: Number(heavy[1]), shown: formatNumber(Number(heavy[1]), { locale }) });
    return reason;
  };
}

export function FlaggedUsersPage() {
  const t = useTranslations("admin.fraud.users");
  const tf = useTranslations("admin.fraud");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const users = useFlaggedUsers();
  const canUsers = useCan("admin.users.read");
  const reasonText = useFlagReason();

  const phoneCell = (u: FlaggedUser) =>
    canUsers ? (
      <Link
        href={`/admin/users?q=${encodeURIComponent(u.phone)}`}
        className="font-medium text-default hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        aria-label={t("find", { phone: formatPhone(u.phone) })}
      >
        <Phone value={u.phone} />
      </Link>
    ) : (
      <span className="font-medium text-default">
        <Phone value={u.phone} />
      </span>
    );

  const columns = useMemo<ColumnDef<FlaggedUser>[]>(
    () => [
      { id: "phone", header: t("col.phone"), enableSorting: false, cell: ({ row }) => phoneCell(row.original) },
      { id: "risk", header: t("col.risk"), enableSorting: false, cell: ({ row }) => <RiskBadge level={row.original.risk} /> },
      {
        id: "reason",
        header: t("col.reason"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-default">
            {reasonText(row.original.reason)}
            {row.original.flags.length > 0 && (
              <span dir="auto" className="block text-xs text-muted">
                {row.original.flags.join(" · ")}
              </span>
            )}
          </span>
        ),
      },
      {
        id: "seen",
        header: t("col.lastSeen"),
        enableSorting: false,
        cell: ({ row }) => <span className="text-sm text-muted">{formatRelative(row.original.last_seen, { locale, timeZone })}</span>,
      },
    ],
    // phoneCell and reasonText only read the values listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, locale, timeZone, canUsers],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={tf("title")} subtitle={tf("subtitle")} />
      <section aria-labelledby="flagged" className="space-y-3">
        <div>
          <h2 id="flagged" className="text-lg font-semibold text-default">
            {t("title")}
          </h2>
          <p className="mt-1 text-sm text-muted">{t("help")}</p>
        </div>
        <DataTable
          caption={t("title")}
          data={users.data ?? []}
          columns={columns}
          getRowId={(u) => u.phone}
          loading={users.isPending}
          error={users.error}
          onRetry={() => void users.refetch()}
          empty={<EmptyState title={t("empty")} />}
          renderCard={(u) => (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                {phoneCell(u)}
                <RiskBadge level={u.risk} />
              </div>
              <p className="text-sm text-default">{reasonText(u.reason)}</p>
              {u.flags.length > 0 && (
                <p dir="auto" className="text-xs text-muted">
                  {u.flags.join(" · ")}
                </p>
              )}
              <p className="text-xs text-subtle">{formatRelative(u.last_seen, { locale, timeZone })}</p>
            </div>
          )}
        />
        {users.data && users.data.length >= 100 && <p className="text-xs text-muted">{t("first100")}</p>}
      </section>
    </div>
  );
}
