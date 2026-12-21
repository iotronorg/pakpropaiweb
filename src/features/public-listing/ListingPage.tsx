/**
 * SCR-PUB-011 public listing page (FE-PUB-002), rendered on the server from the public endpoint:
 * photos, price, key facts, market details, description, amenities, the approximate place with nearby
 * places (OSM, with attribution), the lister (and licence numbers where a market requires them), share,
 * "Ask on WhatsApp" and "Message the lister" (FE-PUB-005, `ContactLister`), other listings of the same
 * property (backend KI-126), similar listings. The manager of the listing also sees its status (ManageBanner).
 *
 * Backend s48 (FE-PUB-006): "Ask on WhatsApp" opens the answer's `contact.whatsapp_url` — the organization's
 * own number once Meta confirmed it, else the platform's; no button when `contact` is null (FBG-098).
 * Market details are labelled from `attribute_labels` (English) unless we have a translation (FBG-099).
 *
 * Motion (UX-AUD-009, option C): sections below the photos fade up as they scroll in, similar listings lift
 * under the pointer, a chosen photo fades in. CSS only; none for reduced motion.
 *
 * "Report this listing" (UX-AUD-026, `ReportListing`) sits under the lister's card.
 *
 * Not here: a map (no map library in the app; the public point is approximate anyway).
 */
import { BadgeCheck, MapPin, MessageCircle } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Card } from "@/components/ui/Surface";
import { formatDate, formatMoney, formatNumber, type AppLocale } from "@/lib/format";
import { sizeText } from "@/lib/listings";
import { ContactLister } from "./ContactLister";
import { getSimilarListings, listingPath, type PublicCard, type PublicListing } from "./data";
import { Gallery } from "./Gallery";
import { ManageBanner } from "./ManageBanner";
import { PublicHeader } from "./PublicHeader";
import { ReportListing } from "./ReportListing";
import { ShareButton } from "./ShareButton";

type T = Awaited<ReturnType<typeof getTranslations>>;

type AttributeLabel = { label?: string; type?: string; choices?: Record<string, string> };

const words = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/**
 * Market details as [label, value] rows, by the workspace's rules (`useAttributeText`): our translation of
 * the key or value when there is one, else the backend's English label (FBG-099), else the key in words.
 */
export function attributeRows(attributes: unknown, labels: unknown, t: T, locale: AppLocale): [string, string][] {
  if (!attributes || typeof attributes !== "object") return [];
  const specs = (labels && typeof labels === "object" ? labels : {}) as Record<string, AttributeLabel>;
  const rows: [string, string][] = [];
  for (const [key, v] of Object.entries(attributes as Record<string, unknown>)) {
    const spec = specs[key] ?? {};
    const name = t.has(`listings.attributes.labels.${key}`) ? t(`listings.attributes.labels.${key}`) : spec.label || words(key);
    let text: string | null = null;
    if (typeof v === "boolean") text = v ? t("publicListing.yes") : t("publicListing.no");
    else if (typeof v === "number") text = formatNumber(v, { locale });
    else if (typeof v === "string" && v !== "") {
      text = t.has(`listings.attributes.values.${key}.${v}`)
        ? t(`listings.attributes.values.${key}.${v}`)
        : t.has(`listings.attributes.values.common.${v}`)
          ? t(`listings.attributes.values.common.${v}`)
          : spec.choices?.[v] || (spec.type === "enum" ? words(v) : v);
    }
    if (text !== null) rows.push([name, text]);
  }
  return rows;
}

export function priceText(l: Pick<PublicListing, "price" | "currency" | "price_type">, t: T, locale: AppLocale): string {
  if (l.price == null) return t("publicListing.priceOnRequest");
  const money = formatMoney(l.price, l.currency, { locale });
  return l.price_type && l.price_type !== "total" && t.has(`publicListing.per.${l.price_type}`) ? t(`publicListing.per.${l.price_type}`, { price: money }) : money;
}

function label(t: T, key: string, fallback: string): string {
  return t.has(key) ? t(key) : fallback;
}

/** `similar` is a slot (the route streams `<SimilarListings>` in it) so the page itself stays testable. */
export async function ListingPage({ listing: l, signedIn, similar }: { listing: PublicListing; signedIn: boolean; similar?: ReactNode }) {
  const t = await getTranslations();
  const locale = (await getLocale()) as AppLocale;
  // `location_path` is a slug path (ae/dubai/…), not words; a listing placed at city level repeats the city.
  const place = [...new Set([l.location, l.city].filter(Boolean))].join(", ");
  const n = (v: number) => formatNumber(v, { locale });
  const facts: [string, string][] = [
    [t("publicListing.fact.purpose"), label(t, `listings.purpose.${l.purpose}`, l.purpose)],
    ...(l.category ? [[t("publicListing.fact.type"), [label(t, `listings.category.${l.category}`, l.category), l.subtype && label(t, `listings.subtype.${l.subtype}`, l.subtype.replace(/_/g, " "))].filter(Boolean).join(" · ")] as [string, string]] : []),
    ...(l.size ? [[t("publicListing.fact.size"), sizeText(l.size, locale)] as [string, string]] : []),
    ...(l.bedrooms != null ? [[t("publicListing.fact.bedrooms"), n(l.bedrooms)] as [string, string]] : []),
    ...(l.bathrooms != null ? [[t("publicListing.fact.bathrooms"), n(l.bathrooms)] as [string, string]] : []),
    ...(l.floor != null ? [[t("publicListing.fact.floor"), l.total_floors != null ? t("publicListing.floorOf", { floor: n(l.floor), total: n(l.total_floors) }) : n(l.floor)] as [string, string]] : []),
    ...(l.year_built != null ? [[t("publicListing.fact.yearBuilt"), String(l.year_built)] as [string, string]] : []),
    ...(l.parking_spaces != null ? [[t("publicListing.fact.parking"), n(l.parking_spaces)] as [string, string]] : []),
    ...(l.furnishing ? [[t("publicListing.fact.furnishing"), label(t, `listings.form.furnishedOpt.${l.furnishing}`, l.furnishing)] as [string, string]] : []),
    ...(l.completion ? [[t("publicListing.fact.completion"), label(t, `listings.form.constructionOpt.${l.completion}`, l.completion)] as [string, string]] : []),
    ...(l.pets_allowed != null ? [[t("publicListing.fact.pets"), l.pets_allowed ? t("publicListing.yes") : t("publicListing.no")] as [string, string]] : []),
    ...(l.installments ? [[t("publicListing.fact.installments"), t("publicListing.yes")] as [string, string]] : []),
  ];
  const lic = l.lister.licences;
  const licences = lic
    ? ([
        [t("publicListing.licence.permit"), lic.permit],
        [t("publicListing.licence.brn"), lic.agent_brn],
        [t("publicListing.licence.orn"), lic.agency_orn],
      ].filter(([, v]) => !!v) as [string, string][])
    : [];
  const path = listingPath(l.slug);
  const market = attributeRows(l.attributes, l.attribute_labels, t, locale);
  const copies = l.also_listed ?? [];
  const moreCopies = (l.also_listed_count ?? 0) - copies.length;
  const listerName = l.lister.name || label(t, `publicListing.listerType.${l.lister.type}`, t("publicListing.listerType.client"));

  return (
    <div className="min-h-dvh bg-canvas">
      <PublicHeader />
      <main id="main-content" className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        {signedIn && <ManageBanner id={l.id} />}
        <header className="space-y-2">
          <h1 className="text-2xl font-semibold text-default md:text-3xl">
            <bdi>{l.title}</bdi>
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <span className="inline-flex items-center gap-1">
              <MapPin aria-hidden className="size-4" />
              <bdi>{place}</bdi>
            </span>
            <span dir="ltr">{l.ref_no}</span>
            {l.verified && (
              <span className="inline-flex items-center gap-1 rounded-badge border border-success-border bg-success-subtle px-1.5 py-0.5 text-xs font-medium text-success-fg">
                <BadgeCheck aria-hidden className="size-3.5" />
                {t("publicListing.verified")}
              </span>
            )}
            {l.status === "under_offer" && <StatusBadge tone="warning" label={label(t, "listings.status.under_offer", "Under offer")} />}
          </div>
          {/* Phones: the price before the photos (the side panel comes after the description). */}
          <p className="text-xl font-semibold tabular-nums text-default lg:hidden">{priceText(l, t, locale)}</p>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-6">
            <Gallery images={l.images} title={l.title} />

            {/* No reveal: the key facts sit across the fold on a desktop and must never load half faded. */}
            <section aria-labelledby="facts" className="space-y-3">
              <h2 id="facts" className="text-lg font-semibold text-default">
                {t("publicListing.keyFacts")}
              </h2>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
                {facts.map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-sm text-muted">{k}</dt>
                    <dd className="font-medium text-default">
                      <bdi>{v}</bdi>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            {market.length > 0 && (
              <section aria-labelledby="market" className="landing-reveal space-y-3">
                <h2 id="market" className="text-lg font-semibold text-default">
                  {t("publicListing.marketDetails")}
                </h2>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
                  {market.map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-sm text-muted">
                        <bdi>{k}</bdi>
                      </dt>
                      <dd className="font-medium text-default">
                        <bdi>{v}</bdi>
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {l.description && (
              <section aria-labelledby="about" className="landing-reveal space-y-2">
                <h2 id="about" className="text-lg font-semibold text-default">
                  {t("publicListing.description")}
                </h2>
                <p className="whitespace-pre-wrap leading-relaxed text-default">
                  <bdi>{l.description}</bdi>
                </p>
              </section>
            )}

            {l.amenities.length > 0 && (
              <section aria-labelledby="amenities" className="landing-reveal space-y-2">
                <h2 id="amenities" className="text-lg font-semibold text-default">
                  {t("publicListing.amenities")}
                </h2>
                <ul className="flex flex-wrap gap-2">
                  {l.amenities.map((a) => {
                    const labels = (a.labels ?? {}) as Record<string, string>;
                    return (
                      <li key={a.key} className="rounded-badge border border-default bg-surface px-2 py-1 text-sm text-default">
                        {labels[locale] || labels.en || a.key.replace(/_/g, " ")}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            <section aria-labelledby="where" className="landing-reveal space-y-2">
              <h2 id="where" className="text-lg font-semibold text-default">
                {t("publicListing.where")}
              </h2>
              <p className="text-default">
                <bdi>{place}</bdi>
              </p>
              {l.location_precision !== "exact" && <p className="text-sm text-muted">{t("publicListing.approximate")}</p>}
              {l.nearby && l.nearby.items.length > 0 && (
                <>
                  <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
                    {l.nearby.items.map((p, i) => (
                      <li key={`${p.kind}-${i}`} className="flex justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate text-default">
                          {label(t, `publicListing.nearbyKind.${p.kind}`, p.kind)}
                          {p.name && (
                            <span className="text-muted">
                              {" "}
                              · <bdi>{p.name}</bdi>
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 tabular-nums text-muted">
                          {t("publicListing.km", { km: formatNumber(p.about_km, { locale, maximumFractionDigits: 1 }) })}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-subtle">
                    {l.nearby.approximate ? t("publicListing.nearbyApprox") + " " : ""}
                    {l.nearby.attribution}
                  </p>
                </>
              )}
            </section>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
            <Card className="space-y-4 p-4">
              <div>
                <p className="text-2xl font-semibold tabular-nums text-default">{priceText(l, t, locale)}</p>
                <div className="mt-1 flex flex-wrap gap-2 text-sm text-muted">
                  {l.price_negotiable && <span>{t("publicListing.negotiable")}</span>}
                  {l.deposit != null && <span>{t("publicListing.deposit", { amount: formatMoney(l.deposit, l.currency, { locale }) })}</span>}
                  {l.service_charge != null && (
                    <span>{t("publicListing.serviceCharge", { amount: formatMoney(l.service_charge, l.currency, { locale }) })}</span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {l.contact && (
                  <a
                    href={l.contact.whatsapp_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-2 rounded-control bg-brand-solid px-4 text-sm font-medium text-on-brand hover:bg-brand-solid-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    <MessageCircle aria-hidden className="size-4" />
                    {t("publicListing.askWhatsapp")}
                  </a>
                )}
                <ContactLister listingId={l.id} title={l.title} lister={listerName} primary={!l.contact} />
                <ShareButton title={l.title} path={path} />
              </div>
              {l.contact && (
                <p className="text-sm text-muted">
                  {l.contact.channel === "organization" ? t("publicListing.contactOrganization") : t("publicListing.contactPlatform")}
                </p>
              )}
            </Card>

            <Card className="space-y-2 p-4">
              <h2 className="text-sm font-semibold text-default">{t("publicListing.listedBy")}</h2>
              <p className="text-default">
                <bdi>{listerName}</bdi>
              </p>
              {licences.length > 0 && (
                <dl className="space-y-1 text-sm">
                  {licences.map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3">
                      <dt className="text-muted">{k}</dt>
                      <dd className="font-medium text-default" dir="ltr">
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              <p className="text-xs text-subtle">
                {t("publicListing.published", { date: formatDate(l.published_at, { locale }) })} ·{" "}
                {t("publicListing.updated", { date: formatDate(l.updated_at, { locale }) })}
              </p>
              <ReportListing listingId={l.id} />
            </Card>

            {copies.length > 0 && (
              <Card className="space-y-2 p-4">
                <h2 className="text-sm font-semibold text-default">{t("publicListing.copies.title")}</h2>
                <p className="text-sm text-muted">{t("publicListing.copies.hint")}</p>
                <ul className="divide-y divide-default">
                  {copies.map((c) => (
                    <li key={c.id} className="py-2">
                      <Link href={listingPath(c.slug)} className="block text-sm text-[var(--ds-brand-fg)] hover:underline focus-visible:outline-2 focus-visible:outline-focus">
                        <bdi className="font-medium tabular-nums">{priceText(c, t, locale)}</bdi> ·{" "}
                        <bdi>{c.lister_name || label(t, `publicListing.listerType.${c.lister_type}`, t("publicListing.listerType.client"))}</bdi>
                      </Link>
                      {c.verified && <p className="text-xs text-success-fg">{t("publicListing.verified")}</p>}
                    </li>
                  ))}
                </ul>
                {moreCopies > 0 && <p className="text-xs text-subtle">{t("publicListing.copies.more", { count: moreCopies })}</p>}
              </Card>
            )}
          </aside>
        </div>

        {similar}
      </main>
    </div>
  );
}

export async function SimilarListings({ listing }: { listing: PublicListing }) {
  const cards = await getSimilarListings(listing);
  if (cards.length === 0) return null;
  const t = await getTranslations();
  const locale = (await getLocale()) as AppLocale;
  return (
    <section aria-labelledby="similar" className="landing-reveal space-y-3">
      <h2 id="similar" className="text-lg font-semibold text-default">
        {t("publicListing.similar")}
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <li key={c.id}>
            <SimilarCard card={c} t={t} locale={locale} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function SimilarCard({ card: c, t, locale }: { card: PublicCard; t: T; locale: AppLocale }) {
  return (
    <Link
      href={listingPath(c.slug)}
      className="landing-lift block h-full overflow-hidden rounded-card border border-default bg-surface hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      {c.image ? (
        /* eslint-disable-next-line @next/next/no-img-element -- photos come from the API's media host */
        <img src={c.image.thumbnail_url || c.image.url} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
      ) : (
        <div aria-hidden className="aspect-[4/3] w-full bg-subtle" />
      )}
      <div className="space-y-1 p-3">
        <p className="font-semibold tabular-nums text-default">{priceText(c, t, locale)}</p>
        <p className="line-clamp-2 text-sm text-default">
          <bdi>{c.title}</bdi>
        </p>
        <p className="truncate text-xs text-muted">
          <bdi>{[c.location, c.city].filter(Boolean).join(", ")}</bdi>
        </p>
      </div>
    </Link>
  );
}
