"use client";

/**
 * SCR-MOD-003 Item review: the listing as the moderator judges it (text, price, flags, reports, appeal),
 * its photos and facts as buyers will see them (from the item itself since backend s48, FBG-095), and the decision
 * panel. Only decisions the backend accepts for the listing's status are offered (`rules.ts`). The
 * decision sends back the `digest` that was shown: a listing edited meanwhile is refused (409 changed)
 * and reloaded. Shortcuts: A/R/S/D choose a decision, N passes this one over and opens the next open item.
 */
import { AlertTriangle, ArrowLeft, Copy, Flag, History as HistoryIcon, ImageOff, MessageSquareWarning, Scale } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { RadioGroup } from "@/components/ui/Choice";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { useSubtypeName } from "@/lib/labels";
import { ownMessage, toApiError } from "@/lib/api/errors";
import { formatDate, formatDateTime, formatMoney, formatNumber, formatRelative, type AppLocale } from "@/lib/format";
import { SIZE_UNITS, listingPrice, listingSize, sizeText } from "@/lib/listings";
import type { SizeUnit } from "@/types";
import { AttributeFacts } from "@/features/listings/ListingAttributes";
import { useMarket } from "@/lib/market/api";
import { moderationScope } from "@/lib/permissions/capabilities";
import { useSession } from "@/lib/session/use-session";
import { nextOpenItem, passOver, useDecide, useModerationItem, type ModerationDetail } from "./api";
import { queueQuery, readFilters } from "./ItemsPage";
import {
  KNOWN_FLAGS,
  NOTE_MAX,
  REASON_CODES,
  SHORTCUTS,
  allowedDecisions,
  decisionLabel,
  needsReasonCode,
  type Decision,
} from "./rules";

export function ItemReviewPage({ id }: { id: string }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("moderation");
  const tListing = useTranslations("listings");
  const locale = useLocale() as AppLocale;
  const search = useSearchParams();
  const filters = readFilters(search);
  const back = `/moderation/items${queueQuery(filters)}`;
  const item = useModerationItem(id);

  if (item.isPending) {
    return (
      <div aria-busy="true" className="space-y-4">
        <span className="sr-only">{t("loading")}</span>
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (item.isError) {
    const kind = toApiError(item.error).kind;
    if (kind === "not_found" || kind === "forbidden") {
      return (
        <div className="space-y-4">
          <BackLink href={back} />
          <h1 className="text-2xl font-semibold text-default">{t("review.notFoundTitle")}</h1>
          <p className="text-sm text-muted">{t("review.notFoundBody")}</p>
        </div>
      );
    }
    return <ErrorState headingLevel={1} variant="page" error={item.error} onRetry={() => void item.refetch()} />;
  }

  const d = item.data;
  return (
    <div className="space-y-6">
      <BackLink href={back} />
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-default">
          <bdi>{d.title || t("items.untitled")}</bdi>
        </h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <span>{d.ref_no}</span>
          <StatusBadge tone="brand" label={t(`reason.${d.reason}`)} />
          <StatusBadge tone="neutral" label={t("review.listingStatus", { status: tListing.has(`status.${d.listing_status}`) ? tListing(`status.${d.listing_status}`) : d.listing_status })} />
          {d.market && <StatusBadge tone="neutral" label={d.market} />}
          <StatusBadge tone="neutral" label={t(`owner.${d.owner_type === "organization" ? "organization" : "private"}`)} />
          {d.status === "open" &&
            (d.overdue ? (
              <StatusBadge tone="danger" label={t("items.overdue", { when: formatRelative(d.due_at, { locale, timeZone }) })} />
            ) : (
              <span>{t("review.due", { when: formatRelative(d.due_at, { locale, timeZone }) })}</span>
            ))}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {d.reason === "appeal" && d.appeal_text && (
            <Card className="space-y-2 p-4">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-default">
                <Scale aria-hidden className="size-4 text-muted" />
                {t("review.appeal")}
              </h2>
              <p className="whitespace-pre-wrap text-sm text-default">
                <bdi>{d.appeal_text}</bdi>
              </p>
            </Card>
          )}
          <History item={d} locale={locale} />
          <Flags flags={d.flags} />
          <Similar item={d} locale={locale} />
          <Listing item={d} locale={locale} />
          <Reports item={d} locale={locale} />
        </div>
        <aside className="lg:sticky lg:top-20 lg:self-start">
          {d.status === "open" ? <DecisionPanel item={d} filters={filters} /> : <Outcome item={d} locale={locale} />}
        </aside>
      </div>
    </div>
  );
}

function BackLink({ href }: { href: string }) {
  const t = useTranslations("moderation");
  return (
    <Link
      href={href}
      className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
      {t("review.back")}
    </Link>
  );
}

function Flags({ flags }: { flags: unknown }) {
  const t = useTranslations("moderation");
  const list = Array.isArray(flags) ? flags.filter((f): f is string => typeof f === "string") : [];
  if (list.length === 0) return null;
  return (
    <Card className="space-y-2 p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-default">
        <AlertTriangle aria-hidden className="size-4 text-warning-fg" />
        {t("review.flags")}
      </h2>
      <ul className="space-y-2">
        {list.map((f) => (
          <li key={f} className="text-sm">
            <span className="font-medium text-default">{(KNOWN_FLAGS as readonly string[]).includes(f) ? t(`flag.${f}.label`) : f}</span>
            {(KNOWN_FLAGS as readonly string[]).includes(f) && <span className="block text-muted">{t(`flag.${f}.help`)}</span>}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Earlier decisions (UX-AUD-064): an appeal is judged against the take-down it is about. */
function History({ item, locale }: { item: ModerationDetail; locale: AppLocale }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("moderation");
  const past = item.history ?? [];
  if (past.length === 0) return null;
  return (
    <Card className="space-y-3 p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-default">
        <HistoryIcon aria-hidden className="size-4 text-muted" />
        {t("review.history")}
      </h2>
      <ol className="divide-y divide-default">
        {past.map((h) => (
          <li key={h.id} className="space-y-1 py-2 text-sm first:pt-0 last:pb-0">
            <p>
              <span className="font-medium text-default">{t(`status.${h.status}`)}</span>
              {h.reason_code && <span className="text-default"> · {t(`reasonCode.${h.reason_code}`)}</span>}
              {h.decided_at && <span className="text-subtle"> · {formatDateTime(h.decided_at, { locale, timeZone })}</span>}
            </p>
            {h.note && (
              <p className="whitespace-pre-wrap text-muted">
                {t("review.pastNote")} <bdi>{h.note}</bdi>
              </p>
            )}
            {h.reports.map((r) => (
              <p key={r.id} className="text-muted">
                {t("review.pastReport", { category: t(`report.${r.category}`) })} {r.text && <bdi>{r.text}</bdi>}
              </p>
            ))}
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** What "Possible duplicate", "Image reused" and "Reposted" point to (UX-AUD-065). */
function Similar({ item, locale }: { item: ModerationDetail; locale: AppLocale }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("moderation");
  const tl = useTranslations("listings");
  const session = useSession().data;
  const rows = item.similar ?? [];
  if (rows.length === 0) return null;
  // Platform moderators have the console's page for any status; market moderators the public page, while it's public.
  const everywhere = session ? moderationScope(session) === "*" : false;
  const hrefOf = (id: string, status: string) =>
    everywhere ? `/admin/properties/${id}` : status === "published" || status === "under_offer" ? `/listings/${id}` : null;
  return (
    <Card className="space-y-3 p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-default">
        <Copy aria-hidden className="size-4 text-muted" />
        {t("review.similar", { count: rows.length })}
      </h2>
      <ul className="divide-y divide-default">
        {rows.map((r) => {
          const href = hrefOf(r.id, r.status);
          return (
            <li key={r.id} className="space-y-1 py-2 text-sm first:pt-0 last:pb-0">
              <p className="flex flex-wrap items-center gap-2">
                {href ? (
                  <a href={href} target="_blank" rel="noopener" className="font-medium text-brand-fg underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                    <bdi>{r.title || t("items.untitled")}</bdi>
                    <span className="sr-only"> {t("review.newTab")}</span>
                  </a>
                ) : (
                  <bdi className="font-medium text-default">{r.title || t("items.untitled")}</bdi>
                )}
                <StatusBadge tone="neutral" label={tl.has(`status.${r.status}`) ? tl(`status.${r.status}`) : r.status} />
                {r.same_photo && <StatusBadge tone="warning" label={t("review.samePhoto")} />}
                {r.same_details && <StatusBadge tone="warning" label={t("review.sameDetails")} />}
              </p>
              <p className="text-muted">
                {[
                  r.ref_no,
                  r.price != null ? formatMoney(r.price, r.currency, { locale }) : null,
                  [r.location, r.city].filter(Boolean).join(", "),
                  r.same_lister ? t("review.sameLister") : t(`owner.${r.owner_type === "organization" ? "organization" : "private"}`),
                  t("review.listedOn", { date: formatDate(r.created_at, { locale, timeZone }) }),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function Listing({ item, locale }: { item: ModerationDetail; locale: AppLocale }) {
  const t = useTranslations("moderation");
  const tl = useTranslations("listings");
  const subtypeName = useSubtypeName();
  const market = useMarket(item.market);
  // Backends before session 48 send neither field: show what there is instead of failing.
  const f: Partial<ModerationDetail["facts"]> = item.facts ?? {};
  const photos = (item.photos ?? []).filter((p) => p.thumbnail_url || p.url);
  const words = (v: string) => v.replace(/_/g, " ");
  const facts: Array<[string, string]> = [];
  const add = (label: string, value: string | null | undefined) => {
    if (value) facts.push([label, value]);
  };
  // Backend s51 (FBG-145): the price's period ("/ year" for a yearly rent); without it, the bare amount.
  add(t("review.price"), item.price != null ? (listingPrice({ price: item.price, currency: item.currency, price_type: f.price_type }, { locale }) ?? formatMoney(item.price, item.currency, { locale })) : null);
  // `location_path` is a slug path (pk/punjab/lahore/…), not words: the place is shown as buyers see it.
  add(t("review.place"), [f.location, f.city].filter(Boolean).join(", "));
  add(tl("detail.facts.purpose"), f.purpose ? (tl.has(`purpose.${f.purpose}`) ? tl(`purpose.${f.purpose}`) : words(f.purpose)) : null);
  add(tl("detail.facts.type"), [f.category && (tl.has(`category.${f.category}`) ? tl(`category.${f.category}`) : words(f.category)), f.subtype && subtypeName(f.subtype)].filter(Boolean).join(" · "));
  // FBG-146: the size as entered (`size_value` + `size_unit`) when sent; otherwise the market-unit text.
  add(
    tl("detail.facts.size"),
    (f.size_value != null && SIZE_UNITS.some((u) => u.value === f.size_unit)
      ? listingSize({ size_value: f.size_value, size_unit: f.size_unit as SizeUnit, size_m2: null }, { locale })
      : null) ??
      (f.size ? sizeText(f.size, locale) : null),
  );
  add(tl("detail.facts.bedrooms"), f.bedrooms != null ? formatNumber(f.bedrooms, { locale }) : null);
  add(tl("detail.facts.bathrooms"), f.bathrooms != null ? formatNumber(f.bathrooms, { locale }) : null);
  const attributes = f.attributes && typeof f.attributes === "object" && !Array.isArray(f.attributes) ? (f.attributes as Record<string, unknown>) : {};

  return (
    <Card className="space-y-4 p-4">
      <h2 className="text-sm font-semibold text-default">{t("review.listing")}</h2>
      {photos.length > 0 ? (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {photos.map((p, n) => (
            <li key={`${p.url}-${n}`}>
              <a href={p.url || p.thumbnail_url} target="_blank" rel="noreferrer noopener" className="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                {/* eslint-disable-next-line @next/next/no-img-element -- photo hosts vary (media host, object storage) */}
                <img
                  src={p.thumbnail_url || p.url}
                  alt={p.alt_text || t("review.photoAlt", { n: n + 1 })}
                  className="aspect-[4/3] w-full rounded-control border border-default object-cover"
                  loading="lazy"
                />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-start gap-2 text-sm text-muted">
          <ImageOff aria-hidden className="mt-0.5 size-4 shrink-0" />
          {t("review.zeroPhotos")}
        </p>
      )}
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-muted">{label}</dt>
            <dd className="font-medium text-default">
              <bdi>{value}</bdi>
            </dd>
          </div>
        ))}
      </dl>
      {Object.keys(attributes).length > 0 && (
        <div>
          <h3 className="mb-1 text-sm text-muted">{t("review.marketDetails")}</h3>
          <AttributeFacts attributes={attributes} schema={market.data?.listing_schema} locale={locale} />
        </div>
      )}
      <div>
        <h3 className="text-sm text-muted">{t("review.description")}</h3>
        <p dir="auto" className="mt-1 whitespace-pre-wrap text-sm text-default">
          {item.description || "—"}
        </p>
      </div>
    </Card>
  );
}

function Reports({ item, locale }: { item: ModerationDetail; locale: AppLocale }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("moderation");
  if (!item.reports?.length) return null;
  return (
    <Card className="space-y-3 p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-default">
        <MessageSquareWarning aria-hidden className="size-4 text-muted" />
        {t("review.reports", { count: item.reports.length })}
      </h2>
      <ul className="divide-y divide-default">
        {item.reports.map((r) => (
          <li key={r.id} className="py-2 text-sm first:pt-0 last:pb-0">
            <span className="font-medium text-default">{t(`report.${r.category}`)}</span>
            <span className="text-subtle"> · {formatRelative(r.created_at, { locale, timeZone })}</span>
            {r.text && (
              <p className="mt-1 whitespace-pre-wrap text-muted">
                <bdi>{r.text}</bdi>
              </p>
            )}
          </li>
        ))}
      </ul>
      <p className="text-xs text-subtle">{t("review.reportersHidden")}</p>
    </Card>
  );
}

function Outcome({ item, locale }: { item: ModerationDetail; locale: AppLocale }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("moderation");
  return (
    <Card className="space-y-2 p-4">
      <h2 className="text-sm font-semibold text-default">{t("review.decided")}</h2>
      <p className="text-sm text-default">{t(`status.${item.status}`)}</p>
      {item.reason_code && <p className="text-sm text-muted">{t(`reasonCode.${item.reason_code}`)}</p>}
      {item.note && (
        <p className="whitespace-pre-wrap text-sm text-muted">
          <bdi>{item.note}</bdi>
        </p>
      )}
      {item.decided_at && <p className="text-xs text-subtle">{formatDateTime(item.decided_at, { locale, timeZone })}</p>}
    </Card>
  );
}

function DecisionPanel({ item, filters }: { item: ModerationDetail; filters: { reason: string; market: string; overdue?: boolean } }) {
  const t = useTranslations("moderation");
  const router = useRouter();
  const toast = useToast();
  const decide = useDecide(item.id);
  const options = allowedDecisions(item.listing_status);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [reasonCode, setReasonCode] = useState("");
  const [note, setNote] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [goingNext, setGoingNext] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const missingReason = !!decision && needsReasonCode(decision) && !reasonCode;

  async function goNext(pass: boolean) {
    if (pass) passOver(item.id);
    setGoingNext(true);
    try {
      const next = await nextOpenItem(item.id, filters);
      router.push(next.id ? `/moderation/items/${encodeURIComponent(next.id)}${queueQuery(filters)}` : `/moderation/items${queueQuery(filters)}`);
      if (!next.id) toast({ title: next.left > 0 ? t("review.queueEnd", { count: next.left }) : t("review.queueEmpty") });
    } catch (e) {
      toast({ tone: "error", title: t("review.nextFailed"), description: ownMessage(e) ?? undefined });
    } finally {
      setGoingNext(false);
    }
  }

  // Shortcuts (not while typing, not with modifier keys).
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const el = e.target instanceof HTMLElement ? e.target : null;
    if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) || el.closest("[role=listbox],[role=dialog]"))) return;
    const action = SHORTCUTS[e.key.toLowerCase()];
    if (!action) return;
    if (action === "next") {
      e.preventDefault();
      void goNext(true);
    } else if (options.includes(action)) {
      e.preventDefault();
      setDecision(action);
      setRefusal(null);
      submitRef.current?.focus();
    }
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  function submit() {
    setSubmitted(true);
    if (!decision || missingReason) {
      // Straight to what's missing: after R, Enter the hands stay on the keyboard.
      panelRef.current?.querySelector<HTMLElement>(decision ? "[role=combobox]" : "[role=radio], input[type=radio]")?.focus();
      return;
    }
    setRefusal(null);
    decide.mutate(
      { decision, seen: item.digest, ...(reasonCode ? { reason_code: reasonCode as (typeof REASON_CODES)[number] } : {}), ...(note.trim() ? { note: note.trim() } : {}) },
      {
        onSuccess: () => {
          toast({ tone: "success", title: t("review.done", { decision: t(`decision.${decisionLabel(decision, item.listing_status)}`) }) });
          void goNext(false);
        },
        onError: (e) => {
          const err = toApiError(e);
          // The listing changed or someone else decided: show the current state and say why.
          if (err.code === "moderation.changed") setRefusal(t("review.refused.changed"));
          else if (err.code === "moderation.decided") setRefusal(t("review.refused.decided"));
          else if (err.code === "moderation.own_listing") setRefusal(t("review.refused.own"));
          else if (err.code === "moderation.forbidden") setRefusal(t("review.refused.market"));
          else if (err.status === 409) setRefusal(ownMessage(e) ?? t("review.refused.state"));
          else setRefusal(ownMessage(e) ?? t("review.refused.other"));
        },
      },
    );
  }

  return (
    <div ref={panelRef}>
    <Card className="space-y-4 p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-default">
        <Flag aria-hidden className="size-4 text-muted" />
        {t("review.decide")}
      </h2>
      {refusal && <Alert tone="warning" title={refusal} />}
      <Field label={t("review.decision")} group error={submitted && !decision ? t("review.chooseDecision") : undefined} required>
        <RadioGroup
          name="decision"
          value={decision ?? ""}
          onValueChange={(v) => {
            setDecision(v as Decision);
            setRefusal(null);
          }}
          options={options.map((o) => ({
            value: o,
            label: (
              <span>
                {t(`decision.${decisionLabel(o, item.listing_status)}`)} <kbd className="ms-1 rounded-badge border border-default px-1 text-[11px] text-subtle">{o[0]!.toUpperCase()}</kbd>
              </span>
            ),
            description: t(`decision.${decisionLabel(o, item.listing_status)}Help`),
          }))}
        />
      </Field>
      {decision && needsReasonCode(decision) && (
        <Field label={t("review.reasonCode")} required error={submitted && missingReason ? t("review.chooseReason") : undefined}>
          <Select
            value={reasonCode}
            onValueChange={setReasonCode}
            placeholder={t("review.reasonPlaceholder")}
            options={REASON_CODES.map((c) => ({ value: c, label: t(`reasonCode.${c}`) }))}
          />
        </Field>
      )}
      <Field label={t("review.note")} helper={t("review.noteHelp", { count: note.length, max: NOTE_MAX })}>
        <Textarea value={note} maxLength={NOTE_MAX} rows={3} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button ref={submitRef} onClick={submit} loading={decide.isPending}>
          {t("review.confirm")}
        </Button>
        <Button variant="secondary" onClick={() => void goNext(true)} loading={goingNext}>
          {t("review.next")} <kbd className="ms-1 rounded-badge border border-default px-1 text-[11px] text-subtle">N</kbd>
        </Button>
      </div>
    </Card>
    </div>
  );
}
