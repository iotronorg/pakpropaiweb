/**
 * FE-AI-005 Investment tab (SCR-ORG-062), against `pakpropai@6b40a04` `apps/properties/investment{,_views}.py`.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { axe } from "jest-axe";
import { http, HttpResponse } from "msw";
import { ToastProvider } from "@/components/ui/Toast";
import { ListingDetailPage, type ListingDetail } from "@/features/listings";
import { EMPTY_INPUTS, canInvest, checkInputs, investmentBody, readNumber } from "@/features/listings/investment";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
let mockTab = "investment";
jest.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(mockTab ? `tab=${mockTab}` : "") }));

const ID = "f16837f3-bc6c-475d-84a7-755b4c584067";
const DETAIL = {
  id: ID, ref_no: "RT-1", title: "10 marla house", city: "Lahore", location: "DHA", size_value: "10.00", size_unit: "marla", size_m2: "252.9", price: 25000000, currency: "PKR", purpose: "sale", country: "PK",
  price_on_request: false, bedrooms: 4, bathrooms: 3, category: "residential", subtype: "house", ai_score: null, primary_image: null, status: "published", created_at: "2026-11-30T10:00:00Z", description: "x",
  legal_status: "unverified", price_type: "total", price_negotiable: true, deposit: null, service_charge: null, floor: null, total_floors: null, year_built: 2019, parking_spaces: 2, furnished_status: null, construction_status: null,
  amenities: [], images: [], status_changed_at: null, published_at: null, expires_at: null, updated_at: "2026-11-30T10:00:00Z", can_manage: false, allowed_transitions: [],
} as unknown as ListingDetail;

const fig = (name: string, value: number, unit = "money") => ({ name, value, unit, formula: `${name} formula` });
const RESULT = {
  currency: "PKR", country: "PK", price: 25000000, listing_id: ID,
  figures: [fig("gross_annual_rent", 1440000), fig("net_yield_pct", 4.62, "pct"), fig("gross_yield_pct", 5.76, "pct"), fig("cash_invested", 25250000), fig("loan_amount", 0), fig("monthly_loan_payment", 0), fig("annual_cash_flow", -55000), fig("cash_on_cash_pct", 4.5, "pct"), fig("brand_new", 7)],
  scenarios: [],
  assumptions: [
    { name: "price", value: 25000000, source: "listing" }, { name: "currency", value: "PKR", source: "listing" },
    { name: "monthly_rent", value: 120000, source: "platform_median", detail: { n: 8, p25: 100000, p75: 140000 } },
    { name: "vacancy_pct", value: 8.33, source: "platform_default" }, { name: "maintenance_pct", value: 7, source: "user" },
    { name: "purchase_costs", value: 250000, source: "market_calculator" }, { name: "annual_property_tax", value: 0, source: "platform_default" },
  ],
  notes: ["A market note."], disclaimer: "General information, not financial advice. From the backend.",
};

type Reply = (body: Record<string, unknown>) => Response | object;
function show(reply: Reply = () => RESULT, detail: Partial<ListingDetail> = {}) {
  const sent: Array<Record<string, unknown>> = [];
  server.use(
    http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json({ ...DETAIL, ...detail } as never)),
    http.post(apiUrl("/investment/calculate/"), async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      sent.push(body);
      const r = reply(body);
      return r instanceof Response ? r : HttpResponse.json(r as never);
    }),
  );
  return {
    sent,
    ...renderWithProviders(<ToastProvider><ListingDetailPage orgId={TEST_ORG_ID} listingId={ID} /></ToastProvider>, { session: makeSession({ account: "agent", role: "agent" }), orgId: TEST_ORG_ID }),
  };
}
beforeEach(() => {
  mockTab = "investment";
});

describe("inputs", () => {
  it("reads numbers as people type them", () => {
    expect([" 8.5 % ", "٨٫٥", "۸", ".5", "", "8,5", "abc", "-1", "−2.5", "-", "."].map(readNumber)).toEqual([8.5, 8.5, 8, 0.5, null, NaN, NaN, -1, -2.5, NaN, NaN]);
  });
  it("keeps to the backend's limits; a loan needs all its numbers", () => {
    expect(checkInputs(EMPTY_INPUTS)).toEqual([]);
    expect(checkInputs({ ...EMPTY_INPUTS, price: 0, vacancy: "101", holding: "2.5", growth: ["51", "x", "3"] }).map((p) => p.field)).toEqual(["price", "vacancy", "holding", "growth0", "growth1"]);
    expect(checkInputs({ ...EMPTY_INPUTS, loan: true, down: "20" }).map((p) => p.field)).toEqual(["rate", "years"]);
    // A fall in price is a scenario (backend s51, FBG-151: −50 to 50); other fields stay 0 or more.
    expect(checkInputs({ ...EMPTY_INPUTS, vacancy: "-1", growth: ["-2", "-51", "50"] }).map((p) => p.field)).toEqual(["vacancy", "growth1"]);
  });
  it("sends only what was typed, zero included; loan numbers only with a loan", () => {
    const v = { ...EMPTY_INPUTS, rent: 0, vacancy: "5", down: "20", rate: "12", years: "15", growth: ["3", "", "3"] as [string, string, string] };
    expect(investmentBody(EMPTY_INPUTS)).toEqual({});
    expect(investmentBody(v)).toEqual({ monthly_rent: 0, vacancy_pct: 5, appreciation_pct: [3] });
    expect(investmentBody({ ...v, loan: true })).toMatchObject({ down_payment_pct: 20, interest_rate_pct: 12, tenure_years: 15 });
  });
  it("only a sale at a total price", () => {
    expect(canInvest(DETAIL)).toBe(true);
    for (const over of [{ purpose: "rent_long" }, { price_on_request: true }, { price: null }, { price_type: "per_sqm" }]) expect(canInvest({ ...DETAIL, ...over } as ListingDetail)).toBe(false);
  });
});

describe("the tab", () => {
  it("shows the figures, how they're worked out, where the assumptions come from and the disclaimer; accessible", async () => {
    const { sent, container } = show();
    expect(await screen.findByText("PKR 2,50,00,000: the asking price")).toBeInTheDocument();
    expect(sent).toEqual([{ listing: ID }]);
    expect(screen.getAllByText("4.62%").length).toBeGreaterThan(0);
    expect(screen.getByText("Full year's rent ÷ price")).toBeInTheDocument();
    expect(screen.getByText("brand new")).toBeInTheDocument(); // a figure we don't know yet keeps the backend's words
    expect(screen.getByText("brand_new formula")).toHaveAttribute("lang", "en");
    expect(screen.queryByText("Monthly loan payment")).toBeNull();
    expect(screen.getByText(/middle asking rent of 8 similar listings/)).toBeInTheDocument();
    expect(screen.getByText("8.33%: our assumption")).toBeInTheDocument();
    expect(screen.getByText(/estimated from the market's published rates/)).toBeInTheDocument();
    expect(screen.getByText(/not estimated for this market/)).toBeInTheDocument();
    expect(screen.queryByText(/^7%/)).toBeNull();
    expect(screen.getByText(/From the backend/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("recalculates after a pause; a wrong number isn't sent; clear all starts again", async () => {
    const { sent } = show();
    const vacancy = await screen.findByLabelText("Time empty (% of the year)");
    await screen.findByText(/From the backend/);
    fireEvent.change(vacancy, { target: { value: "1" } });
    fireEvent.change(vacancy, { target: { value: "15" } });
    await waitFor(() => expect(sent.at(-1)).toEqual({ listing: ID, vacancy_pct: 15 }));
    expect(sent).toHaveLength(2);
    fireEvent.change(vacancy, { target: { value: "150" } });
    expect(screen.getByText("Enter a number from 0 to 100.")).toBeInTheDocument();
    expect(screen.getByText("Correct the marked fields to see the figures.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(vacancy).toHaveValue("");
    expect(await screen.findByText(/From the backend/)).toBeInTheDocument();
    expect(sent).toHaveLength(2);
  });

  it("asks for the rent when there's none to suggest", async () => {
    const { sent } = show((b) => (b.monthly_rent ? RESULT : apiError(400, "validation_error", "x", { monthly_rent: ["A monthly rent"] })));
    expect(await screen.findByText("Enter a monthly rent to see the figures")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Monthly rent"), { target: { value: "90000" } });
    expect(await screen.findByText(/From the backend/)).toBeInTheDocument();
    expect(sent.at(-1)).toEqual({ listing: ID, monthly_rent: 90000 });
  });

  it("a colleague's unpublished listing: works from the price on the page", async () => {
    const { sent } = show((b) => (b.listing ? apiError(404, "not_found", "x") : RESULT));
    expect(await screen.findByText(/From the backend/)).toBeInTheDocument();
    expect(sent).toEqual([{ listing: ID }, { price: 25000000, currency: "PKR", country: "PK" }]);
  });

  it("with a loan and growth rates: the payment and the scenarios; nothing paid in has no return", async () => {
    const scenario = { appreciation_pct: 3, holding_years: 5, value_at_end: 28981852, loan_balance_at_end: 18000000, total_return: 3700000, roi_pct: 12.5 };
    const { container } = show(() => ({ ...RESULT, scenarios: [scenario], figures: [...RESULT.figures.filter((f) => !["loan_amount", "cash_invested"].includes(f.name)), fig("loan_amount", 25000000), fig("cash_invested", 0)] }));
    fireEvent.click(await screen.findByRole("switch", { name: "Buying with a loan" }));
    expect(screen.getAllByText("Needed for a loan.")).toHaveLength(3);
    for (const [name, value] of [["Down payment (% of price)", "0"], ["Interest rate (% a year)", "12"], ["Loan length (years)", "20"], ["Price growth, scenario 1", "3"]]) fireEvent.change(screen.getByLabelText(name), { target: { value } });
    expect(await screen.findByText("Monthly loan payment")).toBeInTheDocument();
    const table = screen.getByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Loan left" })).toBeInTheDocument();
    expect(within(table).getAllByRole("cell").at(-1)).toHaveTextContent("—");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("backend s51: says the disclaimer and fixed notes in the reader's terms, counts the loan paid off, takes a fall in price (FBG-150/151)", async () => {
    const scenario = { appreciation_pct: -2, holding_years: 10, value_at_end: 20425000, loan_balance_at_end: 0, total_return: 900000, roi_pct: 3.6,
      cash_flow_total: 5000000, price_change: -4575000, principal_repaid: 750000, purchase_costs: 250000 };
    const { sent } = show(() => ({
      ...RESULT, scenarios: [scenario],
      notes: ["Tax advice text from the market.", "Advance tax on purchase (section 236K) is not included; it depends on filer status.", "The loan is paid off after 8 years; no loan payments are counted after that."],
      note_codes: [{ code: "market_tax_advice", values: { country: "PK" } }, { code: "pk_236k_not_included", values: {} }, { code: "loan_paid_off", values: { tenure_years: 8 } }],
      disclaimer: "English disclaimer from the backend.", disclaimer_code: "investment.disclaimer",
    }));
    expect(await screen.findByText(/Check figures with a licensed adviser\./)).toBeInTheDocument();
    expect(screen.queryByText("English disclaimer from the backend.")).not.toBeInTheDocument();
    expect(screen.getByText("The loan is paid off after 8 years; no loan payments are counted after that.")).toBeInTheDocument();
    expect(screen.getByText("Tax advice text from the market.")).toHaveAttribute("lang", "en");
    expect(screen.getByText(/plus the part of the loan paid off/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Price growth, scenario 1"), { target: { value: "-2" } });
    await waitFor(() => expect(sent.at(-1)).toMatchObject({ appreciation_pct: [-2] }));
  });

  it("too many calculations: says so and can try again", async () => {
    let n = 0;
    show(() => (n++ === 0 ? apiError(429, "throttled", "x") : RESULT));
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/From the backend/)).toBeInTheDocument();
  });

  it("what's typed survives another tab", async () => {
    show();
    fireEvent.change(await screen.findByLabelText("Monthly rent"), { target: { value: "90000" } });
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Overview" }));
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Investment" }));
    expect(await screen.findByLabelText("Monthly rent")).toHaveValue("90,000");
  });

  it("a rental has no such tab, even by address", async () => {
    const { sent } = show(undefined, { purpose: "rent_long", price_type: "per_month" });
    expect(await screen.findByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("tab", { name: "Investment" })).toBeNull();
    expect(sent).toHaveLength(0);
  });
});
