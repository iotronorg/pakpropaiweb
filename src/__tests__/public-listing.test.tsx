/**
 * FE-PUB-002 public listing page: server data (no credentials, 404 → not public, similar listings
 * exclude the listing), the route (canonical redirect, 404, signed-in "not public" page), the page
 * content, the gallery, sharing, and the manager's status banner.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { createTranslator } from "next-intl";
import messages from "@/messages/en.json";
import { getPublicListing, getSimilarListings, isUuid, listingPath, type PublicListing } from "@/features/public-listing/data";
import { ListingPage } from "@/features/public-listing/ListingPage";
import { Gallery } from "@/features/public-listing/Gallery";
import { ShareButton } from "@/features/public-listing/ShareButton";
import { ManageBanner, findManaged } from "@/features/public-listing/ManageBanner";
import { ReportListing } from "@/features/public-listing/ReportListing";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { OTHER_ORG_ID, TEST_ORG_ID, makeSession } from "@/test/fixtures";

setupMswServer();

jest.mock("next-intl/server", () => ({
  getTranslations: async (namespace?: string) => createTranslator({ locale: "en", messages, namespace: namespace as never }),
  getLocale: async () => "en",
}));

const mockCookies = new Set<string>();
const mockNotFound = jest.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
const mockRedirect = jest.fn((to: string) => {
  throw new Error(`REDIRECT ${to}`);
});
jest.mock("next/headers", () => ({ cookies: async () => ({ has: (n: string) => mockCookies.has(n) }) }));
jest.mock("next/navigation", () => ({
  notFound: () => mockNotFound(),
  permanentRedirect: (to: string) => mockRedirect(to),
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  usePathname: () => "/listings/x",
  useSearchParams: () => new URLSearchParams(),
}));

beforeEach(() => {
  mockCookies.clear();
  mockNotFound.mockClear();
  mockRedirect.mockClear();
});

const ID = "0f0e0d0c-0b0a-4908-8706-050403020100";
const image = (n: number) => ({ url: `https://media.example/p${n}.jpg`, thumbnail_url: `https://media.example/p${n}t.jpg`, alt_text: "", width: 1200, height: 800 });
const copy = (id: string, over = {}) => ({ id, ref_no: `RT-${id}`, slug: `copy-${id}`, price: 24500000, currency: "PKR", price_type: "total", lister_type: "organization", lister_name: "Copycat Realty", verified: false, ...over });
const LISTING = {
  id: ID,
  ref_no: "RT-LHR-2026-000000001",
  title: "Corner house, DHA 5",
  city: "Lahore",
  location: "DHA Phase 5",
  price: 25000000,
  currency: "PKR",
  price_type: "total",
  purpose: "sale",
  category: "residential",
  subtype: null,
  size: "10 Marla",
  bedrooms: 4,
  bathrooms: 5,
  verified: true,
  slug: "corner-house-dha-5-rt-lhr-2026-000000001",
  image: image(1),
  description: "Sunny corner plot.",
  status: "published",
  country: "PK",
  size_m2: 252.9,
  plot_size_m2: null,
  floor: null,
  total_floors: null,
  year_built: 2019,
  parking_spaces: 2,
  pets_allowed: null,
  furnishing: "semi_furnished",
  completion: "ready",
  installments: false,
  price_on_request: false,
  price_negotiable: true,
  deposit: null,
  service_charge: null,
  amenities: [{ key: "gas", labels: { en: "Gas", ur: "گیس" } }],
  attributes: {},
  images: [image(1), image(2)],
  latitude: 31.4,
  longitude: 74.4,
  location_precision: "approximate",
  location_path: "pk/punjab/lahore/dha-phase-5",
  lister: { type: "organization", name: "Crescent Homes", slug: "crescent", licences: null },
  published_at: "2026-11-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
  nearby: { items: [{ kind: "school", name: "Beaconhouse", about_km: 0.8 }], approximate: true, attribution: "© OpenStreetMap contributors" },
  also_listed: [],
  also_listed_count: 0,
} as unknown as PublicListing;

describe("data", () => {
  it("reads the public endpoint without credentials; 404 = not public; 5xx = error", async () => {
    let cookie: string | null = "unset";
    server.use(
      http.get(apiUrl("/public/listings/:key/"), ({ request, params }) => {
        cookie = request.headers.get("cookie");
        if (params.key === "gone") return apiError(404, "not_found", "Listing not found.");
        if (params.key === "boom") return apiError(500, "server_error", "boom");
        return HttpResponse.json(LISTING);
      }),
    );
    expect(await getPublicListing("corner-house-dha-5-rt-lhr-2026-000000001")).toEqual({ kind: "found", listing: LISTING });
    expect(cookie).toBeNull();
    expect(await getPublicListing("gone")).toEqual({ kind: "not_public" });
    expect(await getPublicListing("boom")).toEqual({ kind: "error" });
    expect(await getPublicListing("  ")).toEqual({ kind: "not_public" });
  });

  it("dot segments never reach the API (QA-FE-006): `/listings/..` would read one level up", async () => {
    const real = global.fetch;
    const f = jest.fn();
    global.fetch = f as unknown as typeof fetch;
    try {
      for (const key of [".", "..", " .. "]) expect(await getPublicListing(key)).toEqual({ kind: "not_public" });
      expect(f).not.toHaveBeenCalled();
    } finally {
      global.fetch = real;
    }
  });

  it("similar: same market, purpose, category and city; never the listing itself; failures → none", async () => {
    let query = "";
    server.use(
      http.get(apiUrl("/public/listings/search/"), ({ request }) => {
        query = new URL(request.url).search;
        const card = (id: string) => ({ ...LISTING, id, slug: `s-${id}` });
        return HttpResponse.json({ results: [card(ID), card("a"), card("b")].map((listing) => ({ listing })), total: 3, next_cursor: null, ranking_version: "1", sort: "relevance" });
      }),
    );
    const cards = await getSimilarListings(LISTING);
    expect(cards.map((c) => c.id)).toEqual(["a", "b"]);
    for (const part of ["market=PK", "purpose=sale", "category=residential", "location=Lahore", "collapse_duplicates=true", "limit=5"]) expect(query).toContain(part);
    // Another copy of this property is not "similar": it has its own card.
    const withCopy = { ...LISTING, also_listed: [copy("a")], also_listed_count: 1 } as unknown as PublicListing;
    expect((await getSimilarListings(withCopy)).map((c) => c.id)).toEqual(["b"]);
    server.use(http.get(apiUrl("/public/listings/search/"), () => apiError(400, "bad_request", "x")));
    expect(await getSimilarListings(LISTING)).toEqual([]);
  });

  it("helpers", () => {
    expect(listingPath("a b")).toBe("/listings/a%20b");
    expect(isUuid(ID)).toBe(true);
    expect(isUuid("rt-lhr-2026-000000001")).toBe(false);
  });
});

describe("route", () => {
  async function route(key: string) {
    const { default: Page } = await import("@/app/listings/[slugOrId]/page");
    return Page({ params: Promise.resolve({ slugOrId: key }) });
  }

  it("redirects other addresses to the canonical slug", async () => {
    server.use(http.get(apiUrl("/public/listings/:key/"), () => HttpResponse.json(LISTING)));
    await expect(route(ID)).rejects.toThrow(`REDIRECT /listings/${LISTING.slug}`);
  });

  it("not public → 404 for visitors, the explained page for a signed-in visitor opening it by id", async () => {
    server.use(http.get(apiUrl("/public/listings/:key/"), () => apiError(404, "not_found", "Listing not found.")));
    await expect(route(ID)).rejects.toThrow("NEXT_NOT_FOUND");
    mockCookies.add("access_token");
    const page = await route(ID);
    expect(mockNotFound).toHaveBeenCalledTimes(1);
    expect(page).toBeTruthy();
    // A slug can't be looked up in the private API: 404 even when signed in.
    await expect(route("some-slug-rt-1")).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("metadata: title, description, canonical, image; not public → not indexed", async () => {
    const { generateMetadata } = await import("@/app/listings/[slugOrId]/page");
    server.use(http.get(apiUrl("/public/listings/:key/"), ({ params }) => (params.key === "gone" ? apiError(404, "not_found", "x") : HttpResponse.json(LISTING))));
    const meta = await generateMetadata({ params: Promise.resolve({ slugOrId: LISTING.slug }) });
    expect(meta.title).toBe("Corner house, DHA 5 — RealTron AI");
    expect(meta.description).toBe("Sunny corner plot.");
    expect(meta.alternates?.canonical).toBe(`/listings/${LISTING.slug}`);
    expect(JSON.stringify(meta.openGraph)).toContain("https://media.example/p1.jpg");
    const gone = await generateMetadata({ params: Promise.resolve({ slugOrId: "gone" }) });
    expect(gone.robots).toEqual({ index: false });
  });
});

describe("page", () => {
  it("shows price, facts, description, amenities, place with nearby + attribution, lister; accessible", async () => {
    const ui = await ListingPage({ listing: LISTING, signedIn: false });
    const { container } = renderWithProviders(ui);
    expect(screen.getByRole("heading", { level: 1, name: "Corner house, DHA 5" })).toBeInTheDocument();
    expect(screen.getByText("Verified")).toBeInTheDocument();
    expect(screen.getAllByText(/PKR/).length).toBeGreaterThan(0);
    expect(screen.getByText("Negotiable")).toBeInTheDocument();
    const facts = screen.getByRole("heading", { name: "Key facts" }).parentElement!;
    expect(within(facts).getByText(messages.listings.purpose.sale)).toBeInTheDocument();
    expect(within(facts).getByText("Semi-furnished")).toBeInTheDocument();
    expect(within(facts).getByText("10 Marla")).toBeInTheDocument();
    expect(screen.getByText("Gas")).toBeInTheDocument();
    expect(screen.getByText("The location shown is approximate.")).toBeInTheDocument();
    expect(screen.getByText(/© OpenStreetMap contributors/)).toBeInTheDocument();
    expect(screen.getByText("Crescent Homes")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Your listing" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("Ask on WhatsApp opens the backend's contact link, says who answers, hides without one (FBG-098)", async () => {
    const url = "https://wa.me/923001234567?text=Hi%2C%20I%20am%20interested%20in%20listing%20RT-LHR-1.";
    const org = { ...LISTING, contact: { channel: "organization", whatsapp_url: url, prefilled_text: "x" } } as PublicListing;
    const { unmount } = renderWithProviders(await ListingPage({ listing: org, signedIn: false }));
    expect(screen.getByRole("link", { name: "Ask on WhatsApp" })).toHaveAttribute("href", url);
    expect(screen.getByText(messages.publicListing.contactOrganization)).toBeInTheDocument();
    unmount();
    const platform = { ...org, contact: { ...org.contact!, channel: "platform" } } as PublicListing;
    const second = renderWithProviders(await ListingPage({ listing: platform, signedIn: false }));
    expect(screen.getByText(messages.publicListing.contactPlatform)).toBeInTheDocument();
    second.unmount();
    renderWithProviders(await ListingPage({ listing: { ...LISTING, contact: null } as PublicListing, signedIn: false }));
    expect(screen.queryByRole("link", { name: "Ask on WhatsApp" })).not.toBeInTheDocument();
  });

  it("market details from attribute_labels: labels, choices, yes/no, numbers; none → no section (FBG-099)", async () => {
    const withAttrs = {
      ...LISTING,
      attributes: { corner_plot: true, facing: "north_east", road_width_ft: 40, possession: "" },
      attribute_labels: {
        corner_plot: { label: "Corner plot", type: "boolean" },
        facing: { label: "Facing", type: "enum", choices: { north_east: "North-east" } },
        road_width_ft: { label: "Road width (ft)", type: "integer" },
      },
    } as unknown as PublicListing;
    const { unmount } = renderWithProviders(await ListingPage({ listing: withAttrs, signedIn: false }));
    const section = screen.getByRole("heading", { name: "Market details" }).parentElement!;
    expect(within(section).getByText("Corner plot").closest("div")).toHaveTextContent("Corner plotYes");
    expect(within(section).getByText("Facing").closest("div")).toHaveTextContent("FacingNorth-east");
    expect(within(section).getByText("Road width (ft)").closest("div")).toHaveTextContent("Road width (ft)40");
    expect(within(section).queryByText("Possession")).not.toBeInTheDocument(); // empty value
    unmount();
    renderWithProviders(await ListingPage({ listing: LISTING, signedIn: false }));
    expect(screen.queryByRole("heading", { name: "Market details" })).not.toBeInTheDocument();
  });

  it("lists the other copies of the property with price and lister; none → no card (KI-126)", async () => {
    const copies = [copy("a", { verified: true }), copy("b", { price: null, lister_type: "client", lister_name: null })];
    const withCopies = { ...LISTING, also_listed: copies, also_listed_count: 4 } as unknown as PublicListing;
    const { container, unmount } = renderWithProviders(await ListingPage({ listing: withCopies, signedIn: false }));
    const card = screen.getByRole("heading", { name: "Also listed" }).parentElement!;
    const links = within(card).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/listings/copy-a", "/listings/copy-b"]);
    expect(links[0]).toHaveTextContent(/PKR.*Copycat Realty/);
    expect(links[1]).toHaveTextContent("Price on request · Private owner");
    expect(within(card).getAllByText("Verified")).toHaveLength(1);
    expect(within(card).getByText("and 2 more")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    unmount();
    renderWithProviders(await ListingPage({ listing: LISTING, signedIn: false }));
    expect(screen.queryByRole("heading", { name: "Also listed" })).not.toBeInTheDocument();
  });

  it("price on request and rent per month; licence numbers where a market requires them", async () => {
    const rent = { ...LISTING, price: null, price_on_request: true } as PublicListing;
    const { unmount } = renderWithProviders(await ListingPage({ listing: rent, signedIn: false }));
    expect(screen.getAllByText("Price on request")).toHaveLength(2);
    unmount();
    const ae = { ...LISTING, price: 120000, currency: "AED", price_type: "per_year", lister: { ...LISTING.lister, licences: { permit: "7112345678", agent_brn: "45678", agency_orn: null } } } as PublicListing;
    renderWithProviders(await ListingPage({ listing: ae, signedIn: false }));
    expect(screen.getAllByText(/\/ year/)).toHaveLength(2);
    expect(screen.getByText("7112345678")).toBeInTheDocument();
    expect(screen.getByText("Agent BRN")).toBeInTheDocument();
    expect(screen.queryByText("Agency ORN")).not.toBeInTheDocument();
  });
});

describe("gallery and share", () => {
  it("moves between photos with buttons and thumbnails", () => {
    renderWithProviders(<Gallery images={[image(1), image(2), image(3)]} title="House" />);
    const main = () => screen.getByRole("img", { name: /House, photo/ });
    expect(main()).toHaveAttribute("src", "https://media.example/p1.jpg");
    fireEvent.click(screen.getByRole("button", { name: "Next photo" }));
    expect(main()).toHaveAttribute("src", "https://media.example/p2.jpg");
    fireEvent.click(screen.getByRole("button", { name: "Previous photo" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous photo" }));
    expect(main()).toHaveAttribute("src", "https://media.example/p3.jpg");
    fireEvent.click(screen.getByRole("button", { name: "Show photo 1" }));
    expect(screen.getByRole("button", { name: "Show photo 1" })).toHaveAttribute("aria-current", "true");
  });

  it("no photos says so", () => {
    renderWithProviders(<Gallery images={[]} title="House" />);
    expect(screen.getByText("No photos yet.")).toBeInTheDocument();
  });

  it("copies the link when there is no share sheet", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    renderWithProviders(<ShareButton title="House" path="/listings/house-rt-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/listings/house-rt-1`));
    expect(await screen.findByRole("button", { name: /Link copied/ })).toBeInTheDocument();
  });
});

describe("manager banner", () => {
  const session = makeSession({ role: "owner" });

  it("probes memberships then no organization; a manager gets status and the workspace link", async () => {
    const asked: (string | null)[] = [];
    server.use(
      http.get(apiUrl(`/properties/${ID}/`), ({ request }) => {
        const org = request.headers.get("X-Organization-ID");
        asked.push(org);
        if (org === OTHER_ORG_ID) return apiError(404, "not_found", "x");
        return HttpResponse.json({ id: ID, status: "pending_review", can_manage: true, organization_id: TEST_ORG_ID });
      }),
    );
    const two = makeSession({ role: "owner" });
    two.memberships = [{ ...two.memberships[0]!, organization: { ...two.memberships[0]!.organization, id: OTHER_ORG_ID }, isPrimary: true }, { ...two.memberships[0]!, isPrimary: false }];
    expect(await findManaged(ID, two)).toEqual({ status: "pending_review", orgId: TEST_ORG_ID });
    expect(asked).toEqual([OTHER_ORG_ID, TEST_ORG_ID]);

    renderWithProviders(<ManageBanner id={ID} />, { session });
    expect(await screen.findByText("Your listing · Pending review")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Manage listing" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/listings/${ID}`);
  });

  it("a private owner (no organization) is found by the last probe; no workspace link", async () => {
    server.use(
      http.get(apiUrl(`/properties/${ID}/`), ({ request }) =>
        request.headers.get("X-Organization-ID") ? apiError(404, "not_found", "x") : HttpResponse.json({ id: ID, status: "draft", can_manage: true, organization_id: null }),
      ),
    );
    renderWithProviders(<ManageBanner id={ID} />, { session: makeSession({ account: "client" }) });
    expect(await screen.findByText("Your listing · Draft")).toBeInTheDocument();
    expect(screen.getByText("Manage it where you listed it.")).toBeInTheDocument();
  });

  it("a private owner of a taken-down listing can appeal from the banner (KI-FE-180)", async () => {
    let body: unknown = null;
    let org: string | null = "unset";
    server.use(
      http.get(apiUrl(`/properties/${ID}/`), ({ request }) =>
        request.headers.get("X-Organization-ID") ? apiError(404, "not_found", "x") : HttpResponse.json({ id: ID, status: "suspended", can_manage: true, organization_id: null }),
      ),
      http.post(apiUrl("/moderation/appeals/"), async ({ request }) => {
        body = await request.json();
        org = request.headers.get("X-Organization-ID");
        return new HttpResponse(null, { status: 202 });
      }),
    );
    renderWithProviders(<ManageBanner id={ID} />, { session: makeSession({ account: "client" }) });
    expect(await screen.findByText("It was taken down and isn't public. You can appeal once.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Appeal" }));
    fireEvent.change(await screen.findByRole("textbox", { name: /Why should it be reinstated/ }), { target: { value: "The price is corrected." } });
    fireEvent.click(screen.getByRole("button", { name: "Send appeal" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Appeal sent.");
    expect(body).toEqual({ listing_id: ID, text: "The price is corrected." });
    expect(org).toBe("");
  });

  it("someone who can read but not manage sees nothing; errors show nothing", async () => {
    server.use(http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json({ id: ID, status: "published", can_manage: false, organization_id: TEST_ORG_ID })));
    expect(await findManaged(ID, session)).toBeNull();
    server.use(http.get(apiUrl(`/properties/${ID}/`), () => apiError(500, "server_error", "x")));
    expect(await findManaged(ID, session)).toBeNull();
    server.use(http.get(apiUrl("/auth/me/"), () => apiError(401, "not_authenticated", "x")));
    const { container } = renderWithProviders(<ManageBanner id={ID} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("report this listing (UX-AUD-026)", () => {
  it("a signed-in visitor who doesn't manage it picks a reason and sends; the link then says it was sent", async () => {
    const reports: unknown[] = [];
    server.use(
      http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json({ id: ID, status: "published", can_manage: false, organization_id: TEST_ORG_ID })),
      http.post(apiUrl("/listing-reports/"), async ({ request }) => {
        reports.push(await request.json());
        return new HttpResponse(null, { status: 202 });
      }),
    );
    const { container } = renderWithProviders(<ReportListing listingId={ID} />, { session: makeSession({ account: "client" }) });
    fireEvent.click(await screen.findByRole("button", { name: "Report this listing" }));
    const dialog = await screen.findByRole("dialog", { name: "Report this listing" });
    fireEvent.click(await within(dialog).findByRole("button", { name: "Send report" }));
    expect(await within(dialog).findByText("Choose a reason.", { selector: "p" })).toBeInTheDocument();
    expect(reports).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole("combobox"));
    fireEvent.click(await screen.findByRole("option", { name: "Scam or fraud" }));
    fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "Asked me for a token" } });
    expect(await axe(document.body)).toHaveNoViolations();
    fireEvent.click(within(dialog).getByRole("button", { name: "Send report" }));
    await waitFor(() => expect(reports).toEqual([{ listing_id: ID, category: "fraud", text: "Asked me for a token" }]));
    expect(await screen.findByText("Report sent. Thank you, a moderator will look at it.")).toBeInTheDocument();
    expect(container).not.toHaveTextContent("Report this listing");
  });

  it("the listing's manager gets no link; the daily limit is explained", async () => {
    server.use(http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json({ id: ID, status: "published", can_manage: true, organization_id: TEST_ORG_ID })));
    const first = renderWithProviders(<ReportListing listingId={ID} />, { session: makeSession({ role: "owner" }) });
    await waitFor(() => expect(first.container).toBeEmptyDOMElement());
    first.unmount();

    server.use(
      http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json({ id: ID, status: "published", can_manage: false, organization_id: TEST_ORG_ID })),
      http.post(apiUrl("/listing-reports/"), () => apiError(429, "moderation.limit", "You have reached today's limit.")),
    );
    renderWithProviders(<ReportListing listingId={ID} />, { session: makeSession({ account: "client" }) });
    fireEvent.click(await screen.findByRole("button", { name: "Report this listing" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(await within(dialog).findByRole("combobox"));
    fireEvent.click(await screen.findByRole("option", { name: "Wrong information" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Send report" }));
    expect(await within(dialog).findByText("You've sent many reports today. Try again tomorrow.")).toBeInTheDocument();
  });
});
