"use client";

/**
 * SCR-PUB-014 saved search. The alert's stop link (`?stop=` token) works without signing in: one
 * button pauses the search. Signed in: the search's alerts (frequency, pause/resume), what it looks
 * for, and what matches now. The channel can't be changed here (it needs the person's consent again).
 * What it looks for: chips in the page language from `criteria`, with the places by name (`places`, FBG-100);
 * the backend's `summary` (English) only when the criteria give no chip.
 */
import { BellOff, BellRing } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDateTime, formatMoney, formatNumber, type AppLocale } from "@/lib/format";
import { listingPrice } from "@/lib/listings";
import { useSession } from "@/lib/session/use-session";
import { FREQUENCIES, stopAlerts, useEditSavedSearch, useMatches, useSavedSearch, type SavedSearch } from "./api";
import { ConsumerFrame, ConsumerLoading } from "./ConsumerFrame";

export function SavedSearchPage({ id }: { id: string }) {
  const t = useTranslations("consumer");
  const params = useSearchParams();
  const pathname = usePathname();
  const stop = params.get("stop");
  const locale = useLocale() as AppLocale;
  const session = useSession();
  const signedIn = !!session.data;
  const search = useSavedSearch(id, signedIn);

  if (session.isPending) return <ConsumerLoading />;
  const notFound = search.isError && toApiError(search.error).kind === "not_found";

  return (
    <ConsumerFrame>
      {stop && <StopCard token={stop} onStopped={() => void (signedIn && search.refetch())} />}
      {!signedIn ? (
        <p className="text-sm text-muted">
          {t("saved.signInToManage")}{" "}
          <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="text-[var(--ds-brand-fg)] underline">
            {t("signIn")}
          </Link>
        </p>
      ) : notFound ? (
        <>
          <h1 className="text-2xl font-semibold text-default">{t("saved.notFound")}</h1>
          <p className="text-sm text-muted">{t("saved.notFoundBody")}</p>
        </>
      ) : search.isError ? (
        <ErrorState variant="page" error={search.error} onRetry={() => void search.refetch()} />
      ) : !search.data ? (
        <div className="space-y-3">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : (
        <Details search={search.data} locale={locale} />
      )}
    </ConsumerFrame>
  );
}

function StopCard({ token, onStopped }: { token: string; onStopped: () => void }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("consumer");
  const [state, setState] = useState<"idle" | "busy" | "done" | "invalid" | "failed">("idle");
  const [error, setError] = useState("");
  if (state === "done") {
    return (
      <div role="status">
        <Alert tone="success" title={t("saved.stopped")}>
          {t("saved.stoppedBody")}
        </Alert>
      </div>
    );
  }
  return (
    <Card className="space-y-3 p-4">
      <h1 className="text-xl font-semibold text-default">{t("saved.stopTitle")}</h1>
      <p className="text-sm text-muted">{t("saved.stopBody")}</p>
      {state === "invalid" && <Alert tone="danger" title={t("saved.stopInvalid")} />}
      {state === "failed" && <Alert tone="danger" title={error} />}
      <Button
        variant="danger"
        icon={<BellOff aria-hidden className="size-4" />}
        loading={state === "busy"}
        disabled={state === "invalid"}
        onClick={async () => {
          setState("busy");
          try {
            await stopAlerts(token);
            setState("done");
            onStopped();
          } catch (e) {
            const err = toApiError(e);
            if (err.status === 400) setState("invalid");
            else {
              setError(errorMessage(e));
              setState("failed");
            }
          }
        }}
      >
        {t("saved.stopAction")}
      </Button>
    </Card>
  );
}

function criteriaChips(c: Record<string, unknown>, places: readonly { name: string }[], t: ReturnType<typeof useTranslations>, locale: AppLocale): string[] {
  const chips: string[] = [];
  const s = (v: unknown) => (typeof v === "string" && v ? v : null);
  const o = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
  const purpose = s(c.purpose);
  if (purpose) chips.push(t.has(`saved.purpose.${purpose}`) ? t(`saved.purpose.${purpose}`) : purpose);
  for (const p of places) if (p.name) chips.push(p.name);
  const where = s(o(c.location).free_text);
  if (where && !places.some((p) => p.name === where)) chips.push(where);
  const price = o(c.price);
  const cur = s(price.currency);
  const money = (v: unknown) => (typeof v === "number" ? (cur ? formatMoney(v, cur, { locale, compact: true }) : formatNumber(v, { locale })) : null);
  const lo = money(price.min), hi = money(price.max);
  if (lo && hi) chips.push(`${lo} – ${hi}`);
  else if (hi) chips.push(t("saved.upTo", { price: hi }));
  else if (lo) chips.push(t("saved.from", { price: lo }));
  const beds = o(c.bedrooms).min;
  if (typeof beds === "number" && beds > 0) chips.push(t("saved.beds", { count: beds }));
  const keywords = s(c.keywords);
  if (keywords) chips.push(`“${keywords}”`);
  return [...new Set(chips)];
}

function Details({ search: s, locale }: { search: SavedSearch; locale: AppLocale }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const errorMessage = useErrorMessage();
  const t = useTranslations("consumer");
  const edit = useEditSavedSearch(s.id);
  const matches = useMatches(s);
  const chips = criteriaChips((s.criteria ?? {}) as Record<string, unknown>, s.places ?? [], t, locale);
  const paused = !s.is_active;
  const reason = paused ? (["user", "unsubscribed", "criteria"].includes(s.paused_reason) ? t(`saved.pausedReason.${s.paused_reason}`) : t("saved.pausedReason.user")) : null;

  return (
    <>
      <header className="space-y-2">
        <p className="text-sm text-muted">{t("saved.eyebrow")}</p>
        <h1 className="text-2xl font-semibold text-default">
          <bdi>{s.name || t("saved.untitled")}</bdi>
        </h1>
        <StatusBadge tone={paused ? "warning" : "success"} label={paused ? t("saved.paused") : t("saved.active")} />
        {chips.length > 0 && (
          <ul aria-label={t("saved.criteria")} className="flex flex-wrap gap-2 pt-1">
            {chips.map((c) => (
              <li key={c} className="rounded-badge border border-default bg-surface px-2 py-0.5 text-sm text-default">
                <bdi>{c}</bdi>
              </li>
            ))}
          </ul>
        )}
        {chips.length === 0 && s.summary && <p className="text-sm text-muted">{s.summary}</p>}
      </header>

      <Card className="space-y-4 p-4">
        <h2 className="text-base font-semibold text-default">{t("saved.alerts")}</h2>
        {reason && <Alert tone="warning" title={reason} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="frequency" label={t("saved.frequency")}>
            <Select
              value={s.frequency}
              disabled={edit.isPending}
              onValueChange={(frequency) => edit.mutate({ frequency: frequency as SavedSearch["frequency"] })}
              options={FREQUENCIES.map((f) => ({ value: f, label: t(`saved.freq.${f}`) }))}
            />
          </Field>
          <div className="text-sm">
            <p className="text-muted">{t("saved.channel")}</p>
            <p className="mt-2 font-medium text-default">{t(`saved.channels.${s.channel}`)}</p>
          </div>
        </div>
        {s.last_alert_at && <p className="text-xs text-subtle">{t("saved.lastAlert", { date: formatDateTime(s.last_alert_at, { locale, timeZone }) })}</p>}
        {edit.isError && <Alert tone="danger" title={errorMessage(edit.error)} />}
        <Button
          variant={paused ? "primary" : "secondary"}
          loading={edit.isPending}
          icon={paused ? <BellRing aria-hidden className="size-4" /> : <BellOff aria-hidden className="size-4" />}
          onClick={() => edit.mutate({ is_active: paused })}
        >
          {paused ? t("saved.resume") : t("saved.pause")}
        </Button>
      </Card>

      <section aria-labelledby="matches" className="space-y-3">
        <h2 id="matches" className="text-lg font-semibold text-default">
          {t("saved.matches")}
        </h2>
        {matches.isError ? (
          <Alert tone="info" title={t("saved.matchesFailed")} />
        ) : !matches.data ? (
          <Skeleton className="h-24 w-full" />
        ) : matches.data.cards.length === 0 ? (
          <p className="text-sm text-muted">{t("saved.noMatches")}</p>
        ) : (
          <>
            <p className="text-sm text-muted">
              {matches.data.total > matches.data.cards.length
                ? t("saved.matchCountMore", { count: matches.data.total, shown: matches.data.cards.length })
                : t("saved.matchCount", { count: matches.data.total })}
            </p>
            <ul className="grid gap-3 sm:grid-cols-2">
              {matches.data.cards.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/listings/${encodeURIComponent(c.id)}`}
                    className="block h-full rounded-card border border-default bg-surface p-3 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    <p className="font-semibold tabular-nums text-default">
                      {listingPrice(c, { locale }) ?? t("saved.priceOnRequest")}
                    </p>
                    <p className="line-clamp-2 text-sm text-default">
                      <bdi>{c.title}</bdi>
                    </p>
                    <p className="truncate text-xs text-muted">
                      <bdi>{[c.location, c.city].filter(Boolean).join(", ")}</bdi>
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  );
}
