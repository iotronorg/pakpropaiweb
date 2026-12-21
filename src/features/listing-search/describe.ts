/**
 * Reads a client's wish in words ("3 bed house in DHA Lahore under 5 crore") into search criteria (FE-AI-003).
 *
 * The fallback for the backend's reader (`search/parse/`, backend session 51, FBG-147): used on an older backend,
 * or when the AI is stopped or busy. The words are matched here against short lists in English, Roman Urdu, Urdu and Arabic. Nothing is guessed: what was read becomes
 * chips the person can change, and what wasn't is handed back as `unread`.
 */
import type { ListingCategory } from "@/types";
import { NEAR_MAX, TEXT_MAX, type ListingSearch } from "./criteria";

export type DescribeContext = {
  /** How the market quotes rents: an amount said per month is converted where rents are per year, and back. */
  rentPeriod: "month" | "year";
  /** Amenity names in the page language. */
  amenities: ReadonlyArray<{ key: string; label: string }>;
};

export type Described = { found: Partial<ListingSearch>; unread: string };

/** A whole-word pattern that also works for Arabic letters (`\b` doesn't). */
const word = (p: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${p})(?![\\p{L}\\p{N}])`, "iu");

const SCALE: Array<[RegExp, number]> = [
  [/^(crores?|cr|کروڑ)$/iu, 1e7],
  [/^(lakhs?|lacs?|لاکھ)$/iu, 1e5],
  [/^(billion|bn)$/iu, 1e9],
  [/^(million|mn|m|ملین|مليون|ملايين)$/iu, 1e6],
  [/^(thousand|k|ہزار|ألف|الف|آلاف)$/iu, 1e3],
];
const UNIT = "crores?|cr|کروڑ|lakhs?|lacs?|لاکھ|billion|bn|million|mn|m|ملین|مليون|ملايين|thousand|k|ہزار|ألف|الف|آلاف";
const NUM = "\\d[\\d,]*(?:\\.\\d+)?";
const CURRENCY = "pkr|rs\\.?|aed|usd|gbp|cad|\\$|£|روپے|درهم|درہم";
const AMOUNT = `(${NUM})\\s*(${UNIT})?(?:\\s+(${NUM})\\s*(?:lakhs?|lacs?|لاکھ))?`;
const AT_MOST = "under|below|less than|up to|upto|within|max(?:imum)?|at most|budget(?: of| is)?|أقل من|اقل من|حتى|بحدود|ميزانية";
const AT_LEAST = "over|above|more than|from|min(?:imum)?|at least|starting(?: at| from)?|أكثر من|اكثر من";
const PRICE = new RegExp(
  `(?<![\\p{L}\\p{N}.])(?:(${AT_MOST})|(${AT_LEAST})|between|بین|بين)?\\s*(${CURRENCY})?\\s*${AMOUNT}` +
    `(?:\\s*(?:-|–|to|and|se|سے|و|إلى|الى)\\s*(?:${CURRENCY})?\\s*${AMOUNT})?\\s*(${CURRENCY})?(?:\\s*(tak|تک|max))?(?![\\p{L}\\p{N}])`,
  "giu",
);

const PURPOSE: Array<[RegExp, ListingSearch["purpose"]]> = [
  [word("short[- ]?(?:stay|let|term)(?: rent(?:al)?)?|holiday (?:home|let)|إيجار يومي|ايجار يومي"), "rent_short"],
  [word("commercial lease|(?:for |to )?lease"), "lease_commercial"],
  [word("(?:for |to )?rent(?:al|ing)?|to let|kira[iy]e? ?(?:par|pe)?|kiraya|(?:برائے )?کرایہ|کرائے(?: پر| کے لیے)?|(?:لل|ل)?[إا]يجار|استئجار"), "rent_long"],
  [word("(?:for )?sale|(?:to )?buy(?:ing)?|(?:to )?purchase|khareed\\p{L}*|(?:برائے )?فروخت|خرید\\p{L}*|(?:لل)?بيع|شراء"), "sale"],
];

const KINDS: Array<[RegExp, ListingCategory, string | null]> = [
  [word("serviced apartments?"), "hospitality", "serviced_apartment"],
  [word("guest ?houses?"), "hospitality", "guest_house"],
  [word("hotels?|فندق"), "hospitality", "hotel"],
  [word("farm ?houses?|فارم ہاؤس"), "residential", "farmhouse"],
  [word("town ?houses?|تاون ?هاوس"), "residential", "townhouse"],
  [word("pent ?houses?|بنتهاوس"), "residential", "penthouse"],
  [word("upper portions?"), "residential", "upper_portion"],
  [word("lower portions?"), "residential", "lower_portion"],
  [word("villas?|فيلا|ولا"), "residential", "villa"],
  [word("studios?|استوديو"), "residential", "studio"],
  [word("apartments?|flats?|condos?|فلیٹ|اپارٹمنٹ|شقة|شقه|شقق"), "residential", "apartment"],
  [word("commercial plots?|کمرشل پلاٹ"), "land", "commercial_plot"],
  [word("industrial plots?"), "land", "industrial_plot"],
  [word("residential plots?|رہائشی پلاٹ"), "land", "residential_plot"],
  [word("agricultural land|farm ?land|زرعی زمین|[أا]رض زراعية"), "land", "agricultural_land"],
  [word("plots?|land|پلاٹ|زمین|[أا]رض|قطعة"), "land", null],
  [word("offices?|دفتر|آفس|مكتب"), "commercial", "office"],
  [word("shops?|دکان|محل"), "commercial", "shop"],
  [word("showrooms?|شوروم"), "commercial", "showroom"],
  [word("warehouses?|گودام|مستودع"), "industrial", "warehouse"],
  [word("factory|factories|فیکٹری|مصنع"), "industrial", "factory"],
  [word("houses?|homes?|kothi|makaan|makan|ghar|گھر|مکان|کوٹھی|بيت|منزل"), "residential", "house"],
];

const COUNT_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const COUNT = `\\d{1,2}|${Object.keys(COUNT_WORDS).join("|")}`;
const BEDS = word(`(${COUNT})\\s*\\+?\\s*-?\\s*(?:bed(?:room)?s?|br|bhk|kamr\\p{L}*|بیڈ(?: ?روم)?|کمر\\p{L}*|غرف(?:ة|ه)?(?: نوم)?)`);
const BATHS = word(`(${COUNT})\\s*\\+?\\s*-?\\s*(?:bath(?:room)?s?|باتھ(?: ?روم)?|حمام(?:ات)?)`);

const SIZE_WORDS: Array<[string, string]> = [
  ["marlas?|مرلہ|مرلے", "marla"], ["kanals?|کنال", "kanal"], ["sq\\.? ?f(?:ee)?t|sqft|square feet|square foot|قدم(?: مربع)?|مربع فٹ", "sqft"],
  ["sq\\.? ?m|sqm|square met(?:er|re)s?|m2|m²|متر(?: مربع)?|مربع میٹر", "sqm"], ["acres?|ایکڑ|فدان", "acre"], ["gunthas?", "guntha"], ["cents?", "cent"],
];
/** A single size means about that much: 10 % either way. */
const TOLERANCE = 0.1;

const NEAR: Array<[string, string]> = [
  ["schools?|سکول|اسکول|مدرسة", "school"], ["hospitals?|ہسپتال|مستشفى", "hospital"], ["metro(?: station)?|میٹرو|المترو|مترو", "metro"],
  ["train station|railway station", "train_station"], ["bus stop", "bus_stop"], ["mosques?|masjid|مسجد|المسجد", "mosque"], ["parks?|پارک|حديقة", "park"],
  ["malls?|shopping mall|مال|مول", "mall"], ["supermarkets?", "supermarket"], ["airport|ایئرپورٹ|المطار|مطار", "airport"],
];

const FILLER = word(
  "a|an|the|and|or|with|of|is|are|i|we|he|she|they|who|that|my|me|client|customer|buyer|tenant|family|want(?:s|ed)?|need(?:s|ed)?|looking(?: for)?|look|find|show|search(?:ing)?|" +
    "please|some|any|for|to|on|at|in|around|about|approx(?:imately)?|property|properties|listing|listings|place|per|month(?:ly)?|year(?:ly)?|budget|price|size|" +
    "mujhe|chahiye|hai|ka|ki|ke|aur|mein|مجھے|چاہیے|چاہئے|ہے|کا|کی|کے|اور|میں|والا|والی|کو|پر|تک|أريد|اريد|أبحث|ابحث|عن|مع|في|من|و",
);

const digits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));
const count = (s: string) => COUNT_WORDS[s.toLowerCase()] ?? Number(s);
const plain = (s: string) => Number(s.replace(/,/g, ""));
const scaleOf = (unit: string | undefined) => (unit ? (SCALE.find(([rx]) => rx.test(unit))?.[1] ?? 1) : 1);

export function describe(input: string, ctx: DescribeContext): Described {
  const found: Partial<ListingSearch> = {};
  // Read parts are replaced by "|", which also ends a place name.
  let text = ` ${digits(input).replace(/[|\n\r;!?؟]+/g, " | ").replace(/\s+/g, " ").trim()} `;
  const take = (rx: RegExp): RegExpExecArray | null => {
    const m = rx.exec(text);
    if (m) text = `${text.slice(0, m.index)} | ${text.slice(m.index + m[0].length)}`;
    return m;
  };

  // Near something (before the place: "in Lahore near a school").
  for (const [names, kind] of NEAR) {
    const en = `(?:near(?:by)?|close to|next to|walking distance (?:to|from))(?: to)? (?:the |a |an )?(?:${names})`;
    const other = `(?:قريب من|بالقرب من|قرب) (?:ال)?(?:${names})|(?:${names}) (?:ke qareeb|کے قریب|کے پاس)`;
    if ((found.near?.length ?? 0) < NEAR_MAX && take(word(`${en}|${other}`))) found.near = [...(found.near ?? []), kind];
  }

  for (const [names, unit] of SIZE_WORDS) {
    const m = take(word(`(${NUM})(?:\\s*(?:-|–|to|se|سے|إلى)\\s*(${NUM}))?\\s*-?\\s*(?:${names})`));
    if (!m) continue;
    const a = plain(m[1]);
    const b = m[2] ? plain(m[2]) : null;
    if (a <= 0) continue;
    const round = (n: number) => Math.round(n * 100) / 100;
    Object.assign(found, b ? { minSize: Math.min(a, b), maxSize: Math.max(a, b) } : { minSize: round(a * (1 - TOLERANCE)), maxSize: round(a * (1 + TOLERANCE)) }, { unit });
    break;
  }

  const beds = take(BEDS);
  if (beds && count(beds[1]) >= 1 && count(beds[1]) <= 50) found.beds = count(beds[1]);
  const baths = take(BATHS);
  if (baths && count(baths[1]) >= 1 && count(baths[1]) <= 50) found.baths = count(baths[1]);

  // Money. The period is said next to the amount or anywhere: "150k per month".
  const monthly = take(word("per month|a month|monthly|p\\.?m|mahana|ماہانہ|شهري(?:ا|ًا)?"));
  const yearly = monthly ? null : take(word("per year|per annum|a year|yearly|annual(?:ly)?|سالانہ|سنوي(?:ا|ًا)?"));
  const factor = monthly && ctx.rentPeriod === "year" ? 12 : yearly && ctx.rentPeriod === "month" ? 1 / 12 : 1;
  const money = (n: string, unit: string | undefined, lakh: string | undefined) => Math.round((plain(n) * scaleOf(unit) + (lakh ? plain(lakh) * 1e5 : 0)) * factor);
  for (const m of text.matchAll(PRICE)) {
    const [whole, most, least, cur, n1, u1, l1, n2, u2, l2, cur2, after] = m;
    if (!(most || least || cur || cur2 || after || u1 || u2)) continue; // a bare number ("Phase 5") isn't a price
    if (n2) {
      const a = money(n1, u1 ?? u2, l1);
      const b = money(n2, u2 ?? u1, l2);
      found.minPrice = Math.min(a, b);
      found.maxPrice = Math.max(a, b);
    } else {
      const v = money(n1, u1, l1);
      if (least) found.minPrice = v;
      else found.maxPrice = v;
    }
    text = text.replace(whole, " | ");
  }
  if (found.maxPrice === 0) delete found.maxPrice;

  for (const [rx, purpose] of PURPOSE) {
    if (found.purpose) break;
    if (take(rx)) found.purpose = purpose;
  }
  for (const [rx, category, subtype] of KINDS) {
    if (!take(rx)) continue;
    found.category = category;
    found.subtype = subtype;
    break;
  }

  if (take(word("semi[- ]?furnished|نیم فرنشڈ|مفروش جزئي(?:ا|ًا)"))) found.furnishing = "semi_furnished";
  else if (take(word("un-?furnished|غير مفروش(?:ة)?|بغیر فرنیچر"))) found.furnishing = "unfurnished";
  else if (take(word("(?:fully )?furnished|فرنشڈ|مفروش(?:ة)?"))) found.furnishing = "furnished";
  if (take(word("under[- ]construction|off[- ]plan|زیر ?تعمیر|زیرِ تعمیر|قيد الإنشاء"))) found.completion = "under_construction";
  else if (take(word("ready(?: to move(?: in)?)?|تیار|جاهز(?:ة)?"))) found.completion = "ready";
  if (take(word("verified(?: only)?|تصدیق شدہ|موثق(?:ة)?"))) found.verified = true;
  if (take(word("pets? (?:allowed|friendly)|pet-friendly"))) found.pets = true;
  if (take(word("(?:on |in )?inst?all?ments?(?: plan)?|payment plan|قسطوں(?: پر| میں)?|اقساط|[أا]?قساط|بالتقسيط|تقسيط"))) found.installments = true;

  // The place, before amenities: "Garden Town" is a place, not a garden.
  const inPlace = /(?<![\p{L}\p{N}])(?:in|at|around|في)\s+(?:the\s+|an?\s+)?([^|]+?)(?=\s*(?:\||\.\s|$)|,?\s+(?:with|for|and|near|that|which|having|مع)\s)/iu;
  const before = /([^|]+?)\s+(?:میں|mein)(?![\p{L}\p{N}])/iu;
  for (const rx of [inPlace, before]) {
    const m = rx.exec(text);
    const place = m?.[1].replace(FILLER_START, "").replace(/^[\s,.-]+|[\s,.-]+$/g, "");
    if (!m || !place || !/\p{L}/u.test(place)) continue;
    found.place = place.slice(0, TEXT_MAX);
    found.loc = null;
    text = text.replace(m[0], " | ");
    break;
  }

  const amenities = [...ctx.amenities]
    .filter((a) => a.label.trim().length >= 3)
    .sort((a, b) => b.label.length - a.label.length)
    .filter((a) => take(word(a.label.trim().replace(/[.*+?^${}()|[\]\\/]/g, "\\$&"))))
    .map((a) => a.key);
  if (amenities.length) found.amenities = amenities.slice(0, 20);

  const filler = new RegExp(FILLER.source, "giu");
  const unread = text
    .split("|")
    .map((part) => part.replace(filler, " ").replace(/\s+/g, " ").replace(/^[\s,.'"-]+|[\s,.'"-]+$/g, ""))
    .filter((part) => /[\p{L}\p{N}]/u.test(part))
    .join(", ");
  return { found, unread };
}

const FILLER_START = /^(?:\s*(?:مجھے|ہمیں|mujhe|humein)\s+)+/iu;
