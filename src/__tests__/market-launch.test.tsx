/**
 * FE-ANL-007 market launch checks: what an AE, GB, US, CA or PK organization reads on its listings —
 * currency, area units, rent period, licence fields and days — in English, Arabic and Urdu.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider, useTranslations } from "next-intl";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { EditListingPage, type ListingDetail } from "@/features/listings";
import { Overview } from "@/features/listings/ListingDetailPage";
import { formatArea, formatDate, formatMoney, type AppLocale } from "@/lib/format";
import { listingPrice, listingSize, sizeText } from "@/lib/listings";
import { marketName } from "@/lib/market/api";
import ar from "@/messages/ar.json";
import ur from "@/messages/ur.json";
import { makeSession, TEST_ORG_ID } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiUrl, page, server, setupMswServer } from "@/test/server";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), prefetch: jest.fn() }),
  usePathname: () => "/w/org/listings/x/edit",
  useSearchParams: () => new URLSearchParams(""),
}));
setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});

/** Bidi marks are invisible; what a person reads is the rest. */
const read = (s: string | null) => (s ?? "").replace(/[‎‏؜]/g, "");

describe("money by market", () => {
  it.each([
    ["PKR", "per_month", "PKR 1,20,000 / month"],
    ["AED", "per_year", "AED 120,000 / year"],
    ["GBP", "per_month", "GBP 120,000 / month"],
    ["USD", "per_month", "USD 120,000 / month"],
    ["CAD", "per_sqm", "CAD 120,000 / m²"],
    ["AED", "total", "AED 120,000"],
  ])("%s %s", (currency, price_type, shown) => {
    expect(listingPrice({ price: "120000.00", currency, price_type })).toBe(shown);
  });

  it("says the period in the reader's language, and nothing when there is no price", () => {
    const rent = { price: 120000, currency: "AED", price_type: "per_year" };
    expect(read(listingPrice(rent, { locale: "ar" }))).toBe("120,000 AED / سنوياً");
    expect(listingPrice(rent, { locale: "ur" })).toBe("AED 120,000 / سال");
    expect(listingPrice({ price: null, currency: "AED" })).toBeNull();
  });

  it("lakh and crore are words in English and Urdu; Arabic reads millions", () => {
    const short = (locale: AppLocale) => read(formatMoney(12500000, "PKR", { locale, compact: true }));
    expect(short("en")).toBe("PKR 1.25 crore");
    expect(short("ur")).toBe("PKR 1.25 کروڑ");
    expect(short("ar")).toBe("12.5 مليون PKR");
  });
});

describe("sizes by market", () => {
  it("units are in the reader's language", () => {
    expect(formatArea(1250, "sqft", { locale: "ar" })).toBe("1,250 قدم مربع");
    expect(formatArea(10, "marla", { locale: "ur" })).toBe("10 مرلہ");
    expect(listingSize({ size_value: null, size_unit: null, size_m2: "92.9" }, { locale: "ar" })).toBe("92.9 م²");
    expect(sizeText("850 sqft", "en")).toBe("850 sq ft");
    expect(sizeText("850 sqft", "ar")).toBe("850 قدم مربع");
    expect(sizeText("1.5e+06 sqft", "en")).toBe("1,500,000 sq ft"); // the backend's %g
    expect(sizeText("about 10", "ar")).toBe("about 10");
  });
});

describe("days", () => {
  it("a day without a time is the same day in every zone (US and Canada are behind UTC)", () => {
    for (const timeZone of ["America/New_York", "America/Toronto", "Asia/Dubai", undefined])
      expect(formatDate("2026-12-01", { timeZone })).toBe("1 Dec 2026");
    expect(formatDate("2026-12-01T02:00:00Z", { timeZone: "America/Toronto" })).toBe("30 Nov 2026");
  });
});

describe("market names", () => {
  it("are translated; English keeps the market's own", () => {
    expect(marketName("AE", "United Arab Emirates", "en")).toBe("United Arab Emirates");
    expect(marketName("AE", "United Arab Emirates", "ar")).toBe("الإمارات العربية المتحدة");
    expect(marketName("not-a-code", "Somewhere", "ar")).toBe("Somewhere");
  });
});

const RENT = {
  id: "9a2ad0f9-8261-4052-83bf-0ee68e24c13f", ref_no: "RT-DXB-1", title: "Marina flat", city: "Dubai", location: "Dubai Marina",
  status: "published", location_ref: null, purpose: "rent_long", category: "residential", subtype: null, size_value: "1250.00",
  size_unit: "sqft", size_m2: "116.1", bedrooms: 2, bathrooms: 2, floor: null, total_floors: null, year_built: null,
  parking_spaces: null, pets_allowed: null, furnished_status: null, construction_status: null, amenities: [], description: "",
  price: 120000, currency: "AED", price_type: "per_year", price_negotiable: false, price_on_request: false, deposit: 6000,
  service_charge: null, images: [], legal_status: "unverified", ai_score: null, primary_image: null,
  created_at: "2026-12-01T22:00:00Z", updated_at: "2026-12-01T22:00:00Z", published_at: null, expires_at: null, country: "AE",
  attributes: { rera_permit_number: "7114213900", rent_cheques: 4, chiller_free: true },
} as unknown as ListingDetail;

function Facts({ locale }: { locale: AppLocale }) {
  return <Overview p={RENT} t={useTranslations("listings")} locale={locale} />;
}

function renderFacts(locale: AppLocale) {
  const session = { ...makeSession({ account: "developer", role: "owner" }), timeZone: "Asia/Dubai" };
  const ui = <Facts locale={locale} />;
  return renderWithProviders(
    locale === "en" ? ui : (
      <NextIntlClientProvider locale={locale} messages={locale === "ar" ? ar : ur} timeZone="UTC" onError={(e) => { throw e; }}>{ui}</NextIntlClientProvider>
    ),
    { session, orgId: TEST_ORG_ID },
  );
}

describe("a UAE rental on its page", () => {
  it("shows the yearly rent, the deposit, cheques and permit, and the day in the person's zone", async () => {
    const view = renderFacts("en");
    expect(screen.getByText("AED 120,000 / year")).toBeInTheDocument();
    expect(screen.getByText("AED 6,000")).toBeInTheDocument();
    expect(screen.getByText("2 Dec 2026")).toBeInTheDocument(); // 22:00 UTC is the next day in Dubai
    const card = (await screen.findByRole("heading", { name: "Market details · United Arab Emirates" })).parentElement!;
    expect(await within(card).findByText("Rent cheques")).toBeInTheDocument();
    expect(within(card).getByText("4")).toBeInTheDocument();
    expect(within(card).getByText("7114213900")).toBeInTheDocument(); // a number kept as written
    expect(await axe(view.container)).toHaveNoViolations();
  });

  it("reads in Arabic: no English units, periods or labels", async () => {
    renderFacts("ar");
    expect(await screen.findByRole("heading", { name: "تفاصيل السوق · الإمارات العربية المتحدة" })).toBeInTheDocument();
    expect(screen.getByText("1,250 قدم مربع")).toBeInTheDocument();
    expect(screen.getByText((s) => read(s) === "120,000 AED / سنوياً")).toBeInTheDocument();
    expect(screen.getByText("عدد شيكات الإيجار")).toBeInTheDocument();
    expect(screen.getByText("رقم تصريح RERA / Trakheesi")).toBeInTheDocument();
  });
});

describe("editing a UAE listing", () => {
  it("a UAE listing moved from sale to rent is priced per year, and Total isn't offered", async () => {
    const patches: Array<Record<string, unknown>> = [];
    const sale = { ...RENT, purpose: "sale", price_type: "total", price: 2000000, attributes: {} };
    server.use(
      http.get(apiUrl("/properties/taxonomy/"), () => HttpResponse.json({ categories: [{ key: "residential", label: "Residential", subtypes: [] }], amenities: [] })),
      http.get(apiUrl("/locations/"), () => HttpResponse.json(page([]))),
      http.get(apiUrl(`/properties/${RENT.id}/`), () => HttpResponse.json(sale)),
      http.get(apiUrl(`/properties/${RENT.id}/transitions/`), () => HttpResponse.json({ status: "published", allowed: [], history: [] })),
      http.patch(apiUrl(`/properties/${RENT.id}/`), async ({ request }) => {
        patches.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json(sale);
      }),
    );
    const session = makeSession({ account: "developer", role: "owner" });
    renderWithProviders(<ToastProvider><EditListingPage orgId={TEST_ORG_ID} listingId={RENT.id} /></ToastProvider>, { session, orgId: TEST_ORG_ID });
    fireEvent.click(await screen.findByRole("radio", { name: "For rent" }));
    const type = screen.getByRole("combobox", { name: "Price is" });
    expect(type).toHaveTextContent("Per year");
    fireEvent.keyDown(type, { key: "Enter" });
    expect((await screen.findAllByRole("option")).map((o) => o.textContent)).toEqual(["Per year", "Per month"]);
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Save changes", hidden: true }));
    await waitFor(() => expect(patches).toEqual([{ purpose: "rent_long", price_type: "per_year", deposit: 6000 }]));
  });

  it("an owner chooses the listing's agent (a UAE listing is published under their licence)", async () => {
    const patches: Array<Record<string, unknown>> = [];
    server.use(
      http.get(apiUrl("/properties/taxonomy/"), () => HttpResponse.json({ categories: [{ key: "residential", label: "Residential", subtypes: [] }], amenities: [] })),
      http.get(apiUrl("/locations/"), () => HttpResponse.json(page([]))),
      http.get(apiUrl("/leads/tasks/assignees/"), () => HttpResponse.json([{ id: 7, name: "Aisha", user_id: null, employment_type: "internal" }])),
      http.get(apiUrl(`/properties/${RENT.id}/`), () => HttpResponse.json({ ...RENT, attributes: {}, assigned_agent: 3 })),
      http.get(apiUrl(`/properties/${RENT.id}/transitions/`), () => HttpResponse.json({ status: "published", allowed: [], history: [] })),
      http.patch(apiUrl(`/properties/${RENT.id}/`), async ({ request }) => {
        patches.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json(RENT);
      }),
    );
    const session = makeSession({ account: "developer", role: "owner" });
    const view = renderWithProviders(<ToastProvider><EditListingPage orgId={TEST_ORG_ID} listingId={RENT.id} /></ToastProvider>, { session, orgId: TEST_ORG_ID });
    const agent = await screen.findByRole("combobox", { name: "Agent" });
    expect(agent).toHaveTextContent("An agent no longer in the team");
    fireEvent.keyDown(agent, { key: "Enter" });
    fireEvent.keyDown(await screen.findByRole("option", { name: "Aisha" }), { key: "Enter" });
    await waitFor(() => expect(agent).toHaveTextContent("Aisha"));
    expect(await axe(view.container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(patches).toEqual([{ assigned_agent: 7 }]));
  });
});
