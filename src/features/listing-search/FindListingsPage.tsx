"use client";

/**
 * FE-AI-003 Find listings for a client (SCR-ORG-068, `/w/[orgId]/listings/search`, `listings.view_org`).
 *
 *  - Describe what the client wants, or fill in the form; both become chips (the URL holds them, so the search can
 *    be bookmarked and Back works). The backend reads the words (`search/parse/`, backend session 51, FBG-147); on
 *    an older backend, or when the AI is stopped or busy, they are read in the browser (`describe.ts`).
 *  - Opened from a lead (`?lead=`): results can be kept for it (`features/leads/kept.ts`, FBG-148).
 *  - Results are live listings of the organization's market from every lister, best match first, with why each fits
 *    and what doesn't; copies of one property are shown once. They open the public listing page.
 *  - Nothing found: what to drop, with how many listings that gives. A place name with several meanings: choose.
 *  - Choose 2–4 to compare (FE-AI-004): the choice is in the URL (`?compare=`), so it outlives a changed search.
 *  - Backend session 51 (FBG-148): each result's cover photo, and its reasons as codes (said in the page language;
 *    before it, the English sentences are matched in `reasons.ts`).
 */
import { AlertCircle, Bookmark, BookmarkCheck, Check, Search, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Choice";
import { Combobox, type ComboboxOption } from "@/components/ui/Combobox";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { AreaInput, MoneyInput } from "@/components/ui/MarketInputs";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { MAX_IDS, MIN_IDS } from "@/features/compare/facts";
import { comparePath, readSelection } from "@/features/listing-compare/selection";
import { useListingTaxonomy, useLocationSearch } from "@/features/listings/api";
import { placeTrail } from "@/features/listings/ListingFormSections";
import { ListingsNoAccess } from "@/features/listings/ListingsPage";
import { useOrgMarket } from "@/features/listings/NewListingPage";
import { PURPOSES } from "@/features/listings/query";
import { ShareButton } from "@/features/public-listing/ShareButton";
import { useSubtypeName } from "@/lib/labels";
import { areaUnitLabel, formatMoney, formatNumber, type AppLocale, type PricePeriod } from "@/lib/format";
import { LISTING_CATEGORIES, listingPrice, sizeText } from "@/lib/listings";
import type { MarketConfig } from "@/lib/market/api";
import { useCan } from "@/lib/permissions/react";
import { AmbiguousPlaceError, parseDescription, relaxationsOf, unsupportedOf, useListingSearch, type SearchHit } from "./api";
import {
  COMPLETION, EMPTY_SEARCH, FURNISHING, NEAR_KINDS, NEAR_MAX, SEARCH_SORTS, TEXT_MAX, checkSearch, fromCriteria, hasCriteria, parseSearch, relaxed, searchBody, searchToQuery,
  type ListingSearch, type SearchSort,
} from "./criteria";
import { describe } from "./describe";
import { codedReason, readReason } from "./reasons";
import { useToast } from "@/components/ui/Toast";
import { useLead } from "@/features/leads/api";
import { useErrorMessage } from "@/lib/api/use-error-message";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { useKeepListing, useKeptListings, useUnkeepListing } from "@/features/leads/kept";

const ANY = "__any";
const DESCRIBE_MAX = 300;
const COUNTS = [1, 2, 3, 4, 5, 6];
const DAYS = [7, 30, 90];

export function FindListingsPage({ orgId }: { orgId: string }) {
  if (!useCan("listings.view_org")) return <ListingsNoAccess />;
  return <FindListings orgId={orgId} />;
}

type Taxonomy = ReturnType<typeof useListingTaxonomy>["data"];

function FindListings({ orgId }: { orgId: string }) {
  const t = useTranslations("listingSearch");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const market = useOrgMarket(orgId);
  const taxonomy = useListingTaxonomy(market.code, locale).data;
  // Kept here and copied to the address, which follows too late for two quick ticks.
  const [chosen, setChosen] = useState(() => readSelection(params.get("compare")));
  // Choosing a listing must not look like a new search (it would reset the form).
  const searchKey = searchToQuery(parseSearch(new URLSearchParams(params.toString())));
  const search = useMemo(() => parseSearch(new URLSearchParams(searchKey)), [searchKey]);
  const resultsRef = useRef<HTMLHeadingElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // Opened from a lead (FBG-148): results can be kept for it. The lead stays in the address as the search changes.
  const leadId = LEAD_ID.test(params.get("lead") ?? "") ? params.get("lead") : null;

  const address = (next: ListingSearch, ids: string[]) => {
    const qs = [searchToQuery(next), ids.length && `compare=${ids.join(",")}`, leadId && `lead=${leadId}`].filter(Boolean).join("&");
    return qs ? `${pathname}?${qs}` : pathname;
  };
  const go = (next: ListingSearch) => router.push(address(next, chosen), { scroll: false });
  // Not a navigation: nothing to load, and Back shouldn't step through ticks.
  const choose = (ids: string[]) => {
    setChosen(ids);
    window.history.replaceState(null, "", address(search, ids));
  };
  /** The button pressed goes away (a chip, a suggestion): keep the keyboard's place. */
  const goFromResults = (next: ListingSearch) => {
    (hasCriteria(next) ? resultsRef : titleRef).current?.focus();
    go(next);
  };

  const searching = hasCriteria(search);
  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 md:p-6">
      <header>
        <Link href={`/w/${orgId}/listings`} className="inline-flex min-h-6 items-center text-sm text-[var(--ds-brand-fg)] hover:underline focus-visible:outline-2 focus-visible:outline-focus">
          {t("back")}
        </Link>
        <h1 ref={titleRef} tabIndex={-1} className="mt-1 text-2xl font-semibold text-default outline-none">
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
        {leadId && <ForLead orgId={orgId} leadId={leadId} />}
      </header>
      <DescribeBox market={market} taxonomy={taxonomy} onSearch={go} />
      <CriteriaForm search={search} market={market} taxonomy={taxonomy} onSearch={go} />
      {searching ? (
        <Results orgId={orgId} leadId={leadId} search={search} market={market} taxonomy={taxonomy} headingRef={resultsRef} chosen={chosen} onChoose={choose} onSearch={goFromResults} onSort={(sort) => go({ ...search, sort })} />
      ) : (
        <Card>
          <EmptyState icon={<Search />} title={t("start.title")} description={t("start.body")} />
        </Card>
      )}
      {chosen.length > 0 && <CompareBar orgId={orgId} ids={chosen} onClear={() => (titleRef.current?.focus({ preventScroll: true }), choose([]))} />}
    </div>
  );
}

const LEAD_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Which lead the search is for, and the way back to it. */
function ForLead({ orgId, leadId }: { orgId: string; leadId: string }) {
  const t = useTranslations("listingSearch.lead");
  const lead = useLead(orgId as WorkspaceOrgId, leadId);
  const kept = useKeptListings(orgId as WorkspaceOrgId, leadId);
  if (!lead.data) return null;
  const name = lead.data.name || t("unnamed");
  return (
    <p className="mt-2 text-sm text-default">
      {t("for")}{" "}
      <Link href={`/w/${orgId}/leads/${encodeURIComponent(leadId)}`} className="font-medium text-[var(--ds-brand-fg)] hover:underline focus-visible:outline-2 focus-visible:outline-focus">
        <bdi>{name}</bdi>
      </Link>
      {kept.data && <span className="text-muted"> · {t("keptCount", { count: kept.data.length })}</span>}
    </p>
  );
}

/** Keep a result for the lead, or stop keeping it. Not shown on a backend before session 51 (no list: null). */
function KeepButton({ orgId, leadId, listingId, title }: { orgId: string; leadId: string; listingId: string; title: string }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("listingSearch.lead");
  const toast = useToast();
  const kept = useKeptListings(orgId as WorkspaceOrgId, leadId);
  const keep = useKeepListing(orgId as WorkspaceOrgId, leadId);
  const unkeep = useUnkeepListing(orgId as WorkspaceOrgId, leadId);
  if (!kept.data) return null;
  const isKept = kept.data.some((k) => k.property_id === listingId);
  const fail = (e: unknown) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) });
  return (
    <Button
      size="sm"
      variant={isKept ? "secondary" : "ghost"}
      aria-pressed={isKept}
      loading={keep.isPending || unkeep.isPending}
      icon={isKept ? <BookmarkCheck aria-hidden className="size-4" /> : <Bookmark aria-hidden className="size-4" />}
      onClick={() => (isKept ? unkeep.mutate(listingId, { onError: fail }) : keep.mutate(listingId, { onError: fail }))}
    >
      {isKept ? t("kept") : t("keep")}
      <span className="sr-only">: {title}</span>
    </Button>
  );
}

function CompareBar({ orgId, ids, onClear }: { orgId: string; ids: string[]; onClear: () => void }) {
  const t = useTranslations("listingCompare.bar");
  return (
    <section
      aria-label={t("label")}
      className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-default bg-surface px-4 py-3 md:bottom-4 md:mx-0 md:rounded-card md:border md:shadow-sm"
    >
      <p role="status" className="text-sm text-default">
        {ids.length < MIN_IDS ? t("oneMore") : t("count", { count: ids.length, max: MAX_IDS })}
      </p>
      <div className="flex gap-2">
        <Button variant="ghost" onClick={onClear}>
          {t("clear")}
        </Button>
        {ids.length >= MIN_IDS && (
          <Link href={comparePath(orgId, ids)} className={buttonClasses("primary")}>
            {t("compare")}
          </Link>
        )}
      </div>
    </section>
  );
}

/* ── Describe ─────────────────────────────────────────────────────────────── */

function DescribeBox({ market, taxonomy, onSearch }: { market: MarketConfig; taxonomy: Taxonomy; onSearch: (s: ListingSearch) => void }) {
  const t = useTranslations("listingSearch.describe");
  const locale = useLocale();
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState<{ search: ListingSearch; unread: string } | "nothing" | null>(null);
  const [reading, setReading] = useState(false);

  /** The backend reads it (FBG-147); without it — an older backend, the AI stopped or busy — the browser does. */
  async function read(words: string): Promise<{ found: Partial<ListingSearch>; unread: string }> {
    const local = () => describe(words, { rentPeriod: market.rentPeriod, amenities: taxonomy?.amenities ?? [] });
    try {
      const parsed = await parseDescription(words, market.code, locale);
      if (!parsed) return local();
      const found = fromCriteria(parsed.criteria, market);
      // A place with several meanings: searched as said, so the search asks which one.
      if (parsed.ambiguous_location?.text && !found.place) found.place = parsed.ambiguous_location.text.slice(0, TEXT_MAX);
      return { found, unread: parsed.not_understood.join(", ") };
    } catch {
      return local();
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || reading) return;
    setReading(true);
    const { found, unread } = await read(text).finally(() => setReading(false));
    const next = { ...EMPTY_SEARCH, ...found };
    if (!hasCriteria(next)) return setAnswer(unread ? { search: EMPTY_SEARCH, unread } : "nothing");
    setAnswer(unread ? { search: next, unread } : null);
    onSearch(next);
  }

  return (
    <Card className="space-y-3 p-4">
      <form onSubmit={submit} className="space-y-3">
        <Field label={t("label")} name="describe" helper={t("help")}>
          <Textarea
            rows={2}
            dir="auto"
            maxLength={DESCRIBE_MAX}
            value={text}
            placeholder={t("placeholder")}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              // Enter searches; Shift+Enter is a new line. Not while an input method is composing.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) void submit(e);
            }}
          />
        </Field>
        <Button type="submit" icon={<Sparkles aria-hidden className="size-4" />} disabled={!text.trim()} loading={reading}>
          {t("submit")}
        </Button>
      </form>
      {answer === "nothing" && <Alert tone="info" title={t("nothing")} />}
      {answer && answer !== "nothing" && (
        <Alert
          tone="info"
          title={t("unread", { text: answer.unread })}
          action={
            !answer.search.place && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  onSearch({ ...answer.search, place: answer.unread.slice(0, TEXT_MAX) });
                  setAnswer(null);
                }}
              >
                {t("asPlace")}
              </Button>
            )
          }
        >
          {t("unreadBody")}
        </Alert>
      )}
    </Card>
  );
}

/* ── The form ─────────────────────────────────────────────────────────────── */

const TYPED = "typed:";

function PlacePicker({ market, place, loc, onPick }: { market: string; place: string; loc: number | null; onPick: (place: string, loc: number | null) => void }) {
  const t = useTranslations("listings.form");
  const [q, setQ] = useState("");
  const found = useLocationSearch(q, market);
  const nodes = (found.data ?? []).filter((n) => n.level !== "country");
  const typed = q.trim().slice(0, TEXT_MAX);
  const options: ComboboxOption[] = nodes.map((n) => ({ value: String(n.id), label: n.name, description: placeTrail(n.path) }));
  if (typed.length >= 2) options.push({ value: `${TYPED}${typed}`, label: typed, description: t("useTyped") });
  const current = place ? (loc ? String(loc) : `${TYPED}${place}`) : null;
  return (
    <Combobox
      value={current}
      selectedOptions={current ? [{ value: current, label: place }] : []}
      options={options}
      onSearchChange={setQ}
      loading={found.isFetching}
      placeholder={t("pick")}
      searchPlaceholder={t("searchArea")}
      emptyText={typed.length < 2 ? t("typeTwo") : t("noPlaces")}
      onChange={(v) => {
        if (!v) return onPick("", null);
        if (v.startsWith(TYPED)) return onPick(v.slice(TYPED.length), null);
        onPick(nodes.find((n) => String(n.id) === v)?.name ?? place, Number(v));
      }}
    />
  );
}

function CriteriaForm({ search, market, taxonomy, onSearch }: { search: ListingSearch; market: MarketConfig; taxonomy: Taxonomy; onSearch: (s: ListingSearch) => void }) {
  const t = useTranslations("listingSearch");
  const l = useTranslations("listings");
  const subtypeName = useSubtypeName();
  const locale = useLocale() as AppLocale;
  const [v, setV] = useState(search);
  const [more, setMore] = useState(false);
  const [checked, setChecked] = useState(false);
  // URL → form when the search changes elsewhere (the description, a chip, Back).
  const [seen, setSeen] = useState(search);
  if (seen !== search) {
    setSeen(search);
    setV(search);
    setChecked(false);
  }
  const set = (patch: Partial<ListingSearch>) => setV((old) => ({ ...old, ...patch }));
  const problems = checked ? checkSearch(v) : [];
  const unit = v.unit ?? market.defaultAreaUnit;
  const units = market.areaUnits.includes(unit) ? market.areaUnits : [unit, ...market.areaUnits];
  const subtypes = taxonomy?.categories.find((c) => c.key === v.category)?.subtypes ?? [];
  const any = (label: string) => ({ value: ANY, label });
  const pick = (x: string) => (x === ANY ? null : x);
  const counts = (value: number | null) => [any(t("form.any")), ...[...new Set([...COUNTS, ...(value ? [value] : [])])].sort((a, b) => a - b).map((n) => ({ value: String(n), label: t("form.atLeast", { count: formatNumber(n, { locale }) }) }))];

  function submit(e: FormEvent) {
    e.preventDefault();
    setChecked(true);
    const bad = checkSearch(v);
    if (bad.includes("sizeRange")) setMore(true);
    if (bad.length === 0) onSearch(v);
  }

  return (
    <Card className="p-4">
      <form onSubmit={submit} noValidate className="space-y-4">
        <h2 className="text-base font-semibold text-default">{t("form.title")}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label={t("form.place")}>
            <PlacePicker market={market.code} place={v.place} loc={v.loc} onPick={(place, loc) => set({ place, loc })} />
          </Field>
          <Field label={l("filters.purpose")}>
            <Select value={v.purpose ?? ANY} onValueChange={(x) => set({ purpose: pick(x) as ListingSearch["purpose"] })} options={[any(l("filters.anyPurpose")), ...PURPOSES.map((p) => ({ value: p, label: l(`purpose.${p}`) }))]} />
          </Field>
          <Field label={l("filters.category")}>
            <Select value={v.category ?? ANY} onValueChange={(x) => set({ category: pick(x) as ListingSearch["category"], subtype: null })} options={[any(l("filters.anyCategory")), ...LISTING_CATEGORIES.map((c) => ({ value: c.value, label: l(`category.${c.value}`) }))]} />
          </Field>
          <Field label={l("filters.minPrice")} name="min_price" error={problems.includes("priceRange") && l("filters.priceRangeError")}>
            <MoneyInput value={v.minPrice} onChange={(minPrice) => set({ minPrice })} currency={market.currency} maxFractionDigits={0} />
          </Field>
          <Field label={t("form.maxPrice")} name="max_price">
            <MoneyInput value={v.maxPrice} onChange={(maxPrice) => set({ maxPrice: maxPrice || null })} currency={market.currency} maxFractionDigits={0} />
          </Field>
          <Field label={t("form.beds")}>
            <Select value={v.beds ? String(v.beds) : ANY} onValueChange={(x) => set({ beds: x === ANY ? null : Number(x) })} options={counts(v.beds)} />
          </Field>
        </div>
        {v.purpose && v.purpose !== "sale" && <p className="text-xs text-muted">{t(`form.rentPer.${market.rentPeriod}`)}</p>}
        {more && (
          <div id="more-criteria" className="grid gap-4 border-t border-default pt-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label={l("form.subtype")} helper={!v.category && t("form.subtypeHelp")}>
              <Select
                disabled={!v.category}
                value={v.subtype ?? ANY}
                onValueChange={(x) => set({ subtype: pick(x) })}
                options={[any(t("form.any")), ...(v.subtype && !subtypes.some((s) => s.key === v.subtype) ? [{ value: v.subtype, label: subtypeName(v.subtype) }] : []), ...subtypes.map((s) => ({ value: s.key, label: subtypeName(s.key, s.label) }))]}
              />
            </Field>
            <Field label={t("form.baths")}>
              <Select value={v.baths ? String(v.baths) : ANY} onValueChange={(x) => set({ baths: x === ANY ? null : Number(x) })} options={counts(v.baths)} />
            </Field>
            <Field label={t("form.listed")}>
              <Select value={v.days ? String(v.days) : ANY} onValueChange={(x) => set({ days: x === ANY ? null : Number(x) })} options={[any(t("form.anyTime")), ...[...new Set([...DAYS, ...(v.days ? [v.days] : [])])].map((n) => ({ value: String(n), label: t("form.lastDays", { count: n }) }))]} />
            </Field>
            <Field label={t("form.minSize")} name="min_size" error={problems.includes("sizeRange") && t("form.sizeRangeError")}>
              <AreaInput value={{ value: v.minSize, unit }} units={units} onChange={(a) => set({ minSize: a.value, unit: a.unit })} />
            </Field>
            <Field label={t("form.maxSize")} name="max_size">
              <AreaInput value={{ value: v.maxSize, unit }} units={units} onChange={(a) => set({ maxSize: a.value || null, unit: a.unit })} />
            </Field>
            <Field label={l("form.furnished")}>
              <Select value={v.furnishing ?? ANY} onValueChange={(x) => set({ furnishing: pick(x) })} options={[any(t("form.any")), ...FURNISHING.map((k) => ({ value: k, label: l(`form.furnishedOpt.${k}`) }))]} />
            </Field>
            <Field label={l("form.construction")}>
              <Select value={v.completion ?? ANY} onValueChange={(x) => set({ completion: pick(x) })} options={[any(t("form.any")), ...COMPLETION.map((k) => ({ value: k, label: l(`form.constructionOpt.${k}`) }))]} />
            </Field>
            <Field label={l("form.amenities")}>
              <Combobox multiple value={v.amenities} onChange={(amenities) => set({ amenities: amenities.slice(0, 20) })} options={(taxonomy?.amenities ?? []).map((a) => ({ value: a.key, label: a.label }))} placeholder={l("form.pickAmenities")} searchPlaceholder={l("form.searchAmenities")} />
            </Field>
            <Field label={t("form.near")} helper={t("form.nearHelp")}>
              <Combobox multiple value={v.near} onChange={(near) => set({ near: near.slice(0, NEAR_MAX) })} options={NEAR_KINDS.map((k) => ({ value: k, label: t(`near.${k}`), disabled: v.near.length >= NEAR_MAX && !v.near.includes(k) }))} />
            </Field>
            <Field label={t("form.words")} name="words" helper={t("form.wordsHelp")}>
              <Input value={v.words} maxLength={TEXT_MAX} dir="auto" onChange={(e) => set({ words: e.target.value })} />
            </Field>
            <div className="space-y-2 sm:col-span-2">
              <Checkbox label={t("form.verified")} checked={v.verified} onChange={(e) => set({ verified: e.target.checked })} />
              <Checkbox label={t("form.installments")} checked={v.installments} onChange={(e) => set({ installments: e.target.checked })} />
              <Checkbox label={t("form.pets")} checked={v.pets} onChange={(e) => set({ pets: e.target.checked })} />
            </div>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="secondary" icon={<Search aria-hidden className="size-4" />}>
            {t("form.submit")}
          </Button>
          <Button variant="ghost" aria-expanded={more} aria-controls={more ? "more-criteria" : undefined} onClick={() => setMore(!more)}>
            {more ? t("form.less") : t("form.more")}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/* ── Chips ────────────────────────────────────────────────────────────────── */

type Chip = { key: string; label: string; next: ListingSearch };

function useChips(s: ListingSearch, market: MarketConfig, taxonomy: Taxonomy): Chip[] {
  const t = useTranslations("listingSearch");
  const l = useTranslations("listings");
  const subtypeName = useSubtypeName();
  const locale = useLocale() as AppLocale;
  const chips: Chip[] = [];
  const add = (key: string, label: string | 0 | null | false, patch: Partial<ListingSearch>) => {
    if (label) chips.push({ key, label, next: { ...s, ...patch } });
  };
  const between = (a: string | null, b: string | null) => (a && b ? `${a} – ${b}` : b ? t("chip.upTo", { value: b }) : a ? t("chip.from", { value: a }) : null);
  add("purpose", s.purpose && l(`purpose.${s.purpose}`), { purpose: null });
  const subtype = s.subtype && subtypeName(s.subtype, taxonomy?.categories.flatMap((c) => c.subtypes).find((x) => x.key === s.subtype)?.label);
  add("type", subtype || (s.category && l(`category.${s.category}`)), { category: null, subtype: null });
  add("place", s.place, { place: "", loc: null });
  const period: PricePeriod | null = s.purpose && s.purpose !== "sale" ? market.rentPeriod : null;
  const money = (n: number | null) => (n == null ? null : formatMoney(n, market.currency, { locale, compact: true, period }));
  add("price", between(money(s.minPrice), money(s.maxPrice)), { minPrice: null, maxPrice: null });
  add("beds", s.beds && t("chip.beds", { count: s.beds }), { beds: null });
  add("baths", s.baths && t("chip.baths", { count: s.baths }), { baths: null });
  const unit = areaUnitLabel(s.unit ?? market.defaultAreaUnit, locale);
  const size = between(s.minSize != null ? formatNumber(s.minSize, { locale, maximumFractionDigits: 2 }) : null, s.maxSize != null ? formatNumber(s.maxSize, { locale, maximumFractionDigits: 2 }) : null);
  add("size", size && `${size} ${unit}`, { minSize: null, maxSize: null, unit: null });
  add("furnishing", s.furnishing && l(`form.furnishedOpt.${s.furnishing}`), { furnishing: null });
  add("completion", s.completion && l(`form.constructionOpt.${s.completion}`), { completion: null });
  for (const a of s.amenities) add(`a:${a}`, taxonomy?.amenities.find((x) => x.key === a)?.label ?? a.replace(/_/g, " "), { amenities: s.amenities.filter((x) => x !== a) });
  for (const n of s.near) add(`n:${n}`, t("chip.near", { place: t(`near.${n}`) }), { near: s.near.filter((x) => x !== n) });
  add("verified", s.verified && t("form.verified"), { verified: false });
  add("installments", s.installments && t("form.installments"), { installments: false });
  add("pets", s.pets && t("form.pets"), { pets: false });
  add("days", s.days && t("form.lastDays", { count: s.days }), { days: null });
  add("words", s.words && `“${s.words}”`, { words: "" });
  return chips;
}

/* ── Results ──────────────────────────────────────────────────────────────── */

function Results({
  orgId,
  leadId,
  search,
  market,
  taxonomy,
  headingRef,
  chosen,
  onChoose,
  onSearch,
  onSort,
}: {
  orgId: string;
  leadId: string | null;
  search: ListingSearch;
  market: MarketConfig;
  taxonomy: Taxonomy;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  chosen: string[];
  onChoose: (ids: string[]) => void;
  onSearch: (s: ListingSearch) => void;
  onSort: (sort: SearchSort) => void;
}) {
  const t = useTranslations("listingSearch");
  const locale = useLocale() as AppLocale;
  const chips = useChips(search, market, taxonomy);
  const problems = checkSearch(search);
  const body = { ...searchBody(search, market.code, market.defaultAreaUnit), sort: search.sort };
  const q = useListingSearch(orgId, body, problems.length === 0);
  const first = q.data?.pages[0];
  const hits = q.data?.pages.flatMap((p) => p.results) ?? [];
  const ambiguous = q.error instanceof AmbiguousPlaceError ? q.error.candidates : null;
  const unsupported = unsupportedOf(first);

  return (
    <section aria-labelledby="results" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="results" ref={headingRef} tabIndex={-1} className="text-lg font-semibold text-default outline-none">
            {t("results.title")}
          </h2>
          <p role="status" className="text-sm text-muted">
            {first ? t("results.count", { count: first.total }) : q.isFetching ? t("results.searching") : ""}
          </p>
        </div>
        <Select
          aria-label={t("sort.label")}
          value={search.sort}
          onValueChange={(sort) => onSort(sort as SearchSort)}
          options={SEARCH_SORTS.map((s) => ({ value: s, label: t(`sort.${s}`) }))}
          className="w-full sm:w-52"
        />
      </div>
      <ul aria-label={t("chip.list")} className="flex flex-wrap gap-2">
        {chips.map((c) => (
          <li key={c.key}>
            <button
              type="button"
              aria-label={t("chip.remove", { name: c.label })}
              onClick={() => onSearch(c.next)}
              className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-badge border border-default bg-surface px-2.5 py-1 text-sm text-default hover:border-strong hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {/* Their own words keep their direction; ours follow the page's. */}
              {c.key === "place" || c.key === "words" ? <bdi className="truncate">{c.label}</bdi> : <span className="truncate">{c.label}</span>}
              <X aria-hidden className="size-3.5 shrink-0 text-muted" />
            </button>
          </li>
        ))}
      </ul>
      {unsupported.length > 0 && (
        <Alert tone="info" title={t("unsupported.title", { text: unsupported.map((u) => `“${u.text}”`).join(", ") })}>
          {unsupported.some((u) => u.reason === "subjective_or_protected") && <p>{t("unsupported.protected")}</p>}
          {unsupported.some((u) => u.reason === "no_data") && <p>{t("unsupported.noData")}</p>}
        </Alert>
      )}

      {problems.length > 0 ? (
        <Alert tone="warning" title={t("results.badRange")} />
      ) : ambiguous ? (
        <Card className="space-y-3 p-4" role="alert">
          <p className="font-medium text-default">{t("ambiguous.title", { place: search.place })}</p>
          <ul className="flex flex-wrap gap-2">
            {ambiguous.map((c) => (
              <li key={c.id}>
                <Button variant="secondary" size="sm" onClick={() => onSearch({ ...search, loc: c.id, place: c.label.slice(0, TEXT_MAX) })}>
                  <bdi>{c.label}</bdi>
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      ) : q.isError && !first ? (
        <Card>
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        </Card>
      ) : !first ? (
        <div aria-busy className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40 w-full rounded-card" />
          ))}
        </div>
      ) : hits.length === 0 ? (
        <NoResults search={search} first={first} onSearch={onSearch} />
      ) : (
        <>
          <ul aria-label={t("results.title")} className="space-y-3">
            {hits.map((h) => (
              <li key={h.listing.id}>
                <ResultCard hit={h} search={search} taxonomy={taxonomy} locale={locale}>
                  <Checkbox
                    label={
                      <>
                        {t("card.compare")}
                        <span className="sr-only">: {h.listing.title}</span>
                      </>
                    }
                    checked={chosen.includes(h.listing.id)}
                    disabled={chosen.length >= MAX_IDS && !chosen.includes(h.listing.id)}
                    onChange={(e) => onChoose(e.target.checked ? [...chosen, h.listing.id] : chosen.filter((x) => x !== h.listing.id))}
                  />
                  {leadId && <KeepButton orgId={orgId} leadId={leadId} listingId={h.listing.id} title={h.listing.title} />}
                </ResultCard>
              </li>
            ))}
          </ul>
          {q.isError ? (
            <Card>
              {/* A page link lasts a day: starting again gets fresh ones. */}
              <ErrorState error={q.error} onRetry={() => void q.refetch()} />
            </Card>
          ) : (
            q.hasNextPage && (
              <Button variant="secondary" loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>
                {t("results.more")}
              </Button>
            )
          )}
        </>
      )}
    </section>
  );
}

function NoResults({ search, first, onSearch }: { search: ListingSearch; first: Parameters<typeof relaxationsOf>[0]; onSearch: (s: ListingSearch) => void }) {
  const t = useTranslations("listingSearch");
  const options = relaxationsOf(first).flatMap((r) => {
    const next = relaxed(search, r.drop, first?.criteria_echo);
    return next ? [{ ...r, next }] : [];
  });
  return (
    <Card>
      <EmptyState
        icon={<Search />}
        title={t("none.title")}
        description={options.length > 0 ? t("none.relax") : t("none.body")}
        action={
          options.length > 0 && (
            <ul className="flex flex-wrap justify-center gap-2">
              {options.map((o) => (
                <li key={o.drop}>
                  <Button variant="secondary" size="sm" onClick={() => onSearch(o.next)}>
                    {t("none.drop", { what: t(`none.without.${o.drop}`), count: o.count })}
                  </Button>
                </li>
              ))}
            </ul>
          )
        }
      />
    </Card>
  );
}

function ResultCard({ hit, search, taxonomy, locale, children }: { hit: SearchHit; search: ListingSearch; taxonomy: Taxonomy; locale: AppLocale; children: ReactNode }) {
  const t = useTranslations("listingSearch");
  const l = useTranslations("listings");
  const subtypeName = useSubtypeName();
  const p = hit.listing;
  const amenityName = (key: string) => taxonomy?.amenities.find((a) => a.key === key)?.label ?? key.replace(/_/g, " ");
  // The coded reason when the backend sends one for each sentence (FBG-148), else the sentence read here.
  const reason = (text: string, i: number, codes: SearchHit["reason_codes"] | undefined) => {
    const coded = codes && codes.length > i ? codedReason(codes[i]) : null;
    if (coded) {
      const values = { ...coded.values };
      if ("amenity" in values) values.name = amenityName(String(values.amenity));
      return t(`reason.${coded.key}` as never, values as never);
    }
    const r = readReason(text);
    if (!r) return <span lang="en">{text}</span>;
    const values = { ...r.values };
    if (r.key === "amenity") {
      // English name → the amenity asked for → its name in the page language.
      const key = search.amenities.find((k) => k.replace(/_/g, " ") === String(values.name).toLowerCase());
      values.name = taxonomy?.amenities.find((a) => a.key === key)?.label ?? values.name;
    }
    return t(`reason.${r.key}`, values);
  };
  const facts = [
    p.category && [l(`category.${p.category}`), p.subtype && subtypeName(p.subtype)].filter(Boolean).join(" · "),
    p.size && sizeText(p.size, locale),
    p.bedrooms ? t("card.beds", { count: p.bedrooms }) : null,
    p.bathrooms ? t("card.baths", { count: p.bathrooms }) : null,
  ].filter((x): x is string => !!x);
  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        {p.image && (
          // Backend session 51 (FBG-148): the cover photo; the title next to it names the listing.
          // eslint-disable-next-line @next/next/no-img-element -- photo hosts vary (media host, object storage)
          <img
            src={p.image.thumbnail_url || p.image.url}
            alt=""
            loading="lazy"
            className="aspect-[4/3] w-28 shrink-0 rounded-control bg-subtle object-cover"
          />
        )}
        <div className="min-w-0 flex-1 basis-60">
          <p className="text-lg font-semibold tabular-nums text-default">
            <bdi>{listingPrice(p, { locale }) ?? l("priceOnRequest")}</bdi>
          </p>
          <h3 className="text-base font-medium text-default">
            <Link href={`/listings/${encodeURIComponent(p.id)}`} className="hover:underline focus-visible:outline-2 focus-visible:outline-focus">
              <bdi>{p.title}</bdi>
            </Link>
          </h3>
          <p className="text-sm text-muted">
            <bdi>{[p.location, p.city].filter(Boolean).join(", ")}</bdi>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone="brand" label={t("card.match", { score: formatNumber(hit.match_score, { locale }) })} />
          {p.verified && <StatusBadge tone="success" label={l("verification.verified")} />}
          <StatusBadge tone="neutral" label={l.has(`purpose.${p.purpose}`) ? l(`purpose.${p.purpose}`) : p.purpose} />
        </div>
      </div>
      <p className="text-sm text-default">
        {facts.map((f, i) => (
          <span key={i}>
            {i > 0 && " · "}
            <bdi>{f}</bdi>
          </span>
        ))}
      </p>
      {(hit.reasons.length > 0 || hit.tradeoffs.length > 0) && (
        <ul aria-label={t("card.why")} className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {hit.reasons.map((r, i) => (
            <li key={r} className="flex items-start gap-1.5 text-default">
              <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success-fg" />
              <span>{reason(r, i, hit.reason_codes?.length === hit.reasons.length ? hit.reason_codes : undefined)}</span>
            </li>
          ))}
          {hit.tradeoffs.map((r, i) => (
            <li key={r} className="flex items-start gap-1.5 text-muted">
              <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning-fg" />
              <span>{reason(r, i, hit.tradeoff_codes?.length === hit.tradeoffs.length ? hit.tradeoff_codes : undefined)}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-subtle">
          <bdi>{p.ref_no}</bdi>
        </p>
        <div className="flex flex-wrap items-center gap-4">
          {children}
          <ShareButton title={p.title} path={`/listings/${encodeURIComponent(p.id)}`} />
        </div>
      </div>
      {hit.also_listed_count > 0 && (
        <details className="border-t border-default pt-3 text-sm">
          <summary className="cursor-pointer text-default focus-visible:outline-2 focus-visible:outline-focus">{t("card.alsoListed", { count: hit.also_listed_count })}</summary>
          <ul className="mt-2 space-y-1">
            {hit.also_listed.map((c) => (
              <li key={c.id}>
                <Link href={`/listings/${encodeURIComponent(c.id)}`} className="text-[var(--ds-brand-fg)] hover:underline focus-visible:outline-2 focus-visible:outline-focus">
                  <bdi>{c.lister_name || t("card.otherLister")}</bdi> · <bdi>{listingPrice(c, { locale }) ?? l("priceOnRequest")}</bdi>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}
