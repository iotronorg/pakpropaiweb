/**
 * FE-AI-004 Compare listings (SCR-ORG-067), against `pakpropai@6b40a04` `apps/properties/comparison_views.py` and
 * `apps/ai/comparison_narrative.py`.
 */
import { fireEvent, screen, within } from "@testing-library/react";
import { axe } from "jest-axe";
import { http, HttpResponse } from "msw";
import { CompareListingsPage } from "@/features/listing-compare";
import { readNarrative } from "@/features/listing-compare/api";
import { addPath, comparePath, readSelection } from "@/features/listing-compare/selection";
import type { OrgRole } from "@/lib/session/types";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiUrl, server, setupMswServer } from "@/test/server";

let mockSearch = "";
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: mockReplace }),
  usePathname: () => "/w/org/listings/compare",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

setupMswServer();
beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});
beforeEach(() => {
  mockSearch = "";
  mockReplace.mockReset();
});

const A = "0f0e0d0c-0b0a-4908-8706-050403020100";
const B = "1f0e0d0c-0b0a-4908-8706-050403020100";
const C = "2f0e0d0c-0b0a-4908-8706-050403020100";

const item = (id: string, title: string, amount: number, over: object = {}) => ({
  listing: { id, ref_no: `RT-${title}`, title, city: "Lahore", location: "DHA", price: amount, currency: "PKR", price_type: "total", purpose: "sale", category: "residential", subtype: null, size: "10 Marla", bedrooms: 4, bathrooms: 5, verified: true, slug: `s-${title}`, image: null },
  price_on_request: false, price: { amount, currency: "PKR", basis: "total", converted: null }, price_per_m2: null, deposit: null, service_charge: null, size_m2: 252.9, floor: null, year_built: 2019,
  parking_spaces: 2, furnishing: null, completion: "ready", pets_allowed: null, installments: true, verification: "verified", status: "published", listed_days: 3, amenities_only_here: [], match: null, running_costs: null, ...over,
});
const COMPARISON = {
  currency: "PKR", fx: null, items: [item(A, "Alpha", 20_000_000), item(B, "Beta", 30_000_000, { year_built: null })], shared_amenities: ["garden"], amenity_labels: { garden: { en: "Garden" } },
  best: { lowest_price: A, lowest_price_per_m2: null, largest: null, newest_listing: null }, unavailable: [], criteria_echo: null,
};
const NARRATIVE = {
  sentences: [
    { text: "Listing A is PKR 10,000,000 less than Listing B.", cells: ["A.price", "B.price", "A.price"] },
    { text: "Both have 4 bedrooms.", cells: ["A.bedrooms"] },
  ],
  left_out: [{ problems: ["judgement_or_advice"] }], unknowns: [{ row: "year_built", label: "year built", not_specified_for: ["B"] }, { row: "purchase_costs", not_specified_for: ["B"] }], listings: { A, B }, label: "x",
};

function show({ ids = [A, B].join(","), compare = () => HttpResponse.json(COMPARISON), narrative = () => HttpResponse.json({ narrative: NARRATIVE }), role = "agent" as OrgRole, locale }: { ids?: string; compare?: () => Response; narrative?: () => Response; role?: OrgRole; locale?: "en" | "ar" | "ur" } = {}) {
  mockSearch = ids ? `ids=${ids}` : "";
  const asked = { compare: [] as string[], narrative: [] as string[], lang: [] as string[] };
  server.use(
    http.get(apiUrl("/compare/"), ({ request }) => (asked.compare.push(new URL(request.url).searchParams.get("ids") ?? ""), compare())),
    http.get(apiUrl("/compare/narrative/"), ({ request }) => {
      const q = new URL(request.url).searchParams;
      asked.narrative.push(q.get("ids") ?? "");
      asked.lang.push(q.get("lang") ?? "");
      return narrative();
    }),
  );
  return { asked, ...renderWithProviders(<CompareListingsPage orgId={TEST_ORG_ID} />, { session: makeSession({ account: "agent", role }), orgId: TEST_ORG_ID, ...(locale && { locale }) }) };
}
const write = async () => fireEvent.click(await screen.findByRole("button", { name: "Write a comparison" }));

describe("selection", () => {
  it("up to four different listing ids; the rest is dropped", () => {
    expect(readSelection(` ${A.toUpperCase()},x,${B},${A}`)).toEqual([A, B]);
    expect(readSelection([A, B, C, A.replace("0f", "3f"), A.replace("0f", "4f")].join(","))).toHaveLength(4);
    expect(readSelection(null)).toEqual([]);
    expect(comparePath("o", [A, B])).toBe(`/w/o/listings/compare?ids=${A},${B}`);
    expect(comparePath("o", [])).toBe("/w/o/listings/compare");
    expect(addPath("o", [A])).toBe(`/w/o/listings/search?compare=${A}`);
  });
  it("the narrative's letters become listings; what can't be placed is dropped", () => {
    expect(readNarrative({ sentences: [{ text: "x", cells: ["A.price", "D.price", "odd"] }, { cells: [] }], listings: { A } })).toEqual({ sentences: [{ text: "x", cells: [{ row: "price", listing: A }] }], leftOut: 0, unknowns: [] });
    expect(readNarrative(null)).toEqual({ sentences: [], leftOut: 0, unknowns: [] });
  });
});

describe("CompareListingsPage", () => {
  it("shows the listings side by side without asking the AI; accessible", async () => {
    const { asked, container } = show();
    expect(await screen.findByRole("link", { name: "Alpha" })).toHaveAttribute("href", "/listings/s-Alpha");
    expect(asked).toEqual({ compare: [`${A},${B}`], narrative: [], lang: [] });
    expect(screen.getByText("Lowest price")).toBeInTheDocument();
    expect(screen.getByText("Garden")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add a listing" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/listings/search?compare=${A},${B}`);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("only what differs", async () => {
    show();
    fireEvent.click(await screen.findByRole("switch", { name: "Only what differs" }));
    expect(screen.getByRole("rowheader", { name: "Price" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "Built" })).toBeInTheDocument();
    expect(screen.queryByRole("rowheader", { name: "Bedrooms" })).toBeNull();
  });

  it("takes one away", async () => {
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Remove from the comparison: Alpha" }));
    expect(mockReplace).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/listings/compare?ids=${B}`, { scroll: false });
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
  });

  it("writes a comparison when asked; each sentence leads to its cells, even a hidden one", async () => {
    const { asked, container } = show();
    await write();
    const sentence = await screen.findByText(/10,000,000 less/);
    expect(asked.narrative).toEqual([`${A},${B}`]);
    expect(sentence).toHaveAttribute("lang", "en");
    const sources = within(sentence.parentElement as HTMLElement).getAllByRole("button");
    expect(sources.map((x) => x.textContent)).toEqual(["A · Price", "B · Price"]);
    expect(screen.getByText("Built: not stated for B")).toBeInTheDocument();
    expect(screen.queryByText(/Buying costs/)).toBeNull();
    expect(screen.getByText(/1 sentence was left out/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(sources[1]);
    const cell = document.getElementById(`cell-price-${B}`);
    expect(cell).toHaveFocus();
    expect(cell).toHaveClass("bg-ai-subtle");
    fireEvent.click(screen.getByRole("switch", { name: "Only what differs" }));
    expect(document.getElementById(`cell-bedrooms-${A}`)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "A · Bedrooms" }));
    expect(document.getElementById(`cell-bedrooms-${A}`)).toHaveFocus();
    expect(cell).not.toHaveClass("bg-ai-subtle");
  });

  it.each([
    [503, { code: "ai.stopped", narrative: null }, "The AI is paused right now. Try again later."],
    [503, { code: "ai.unavailable", narrative: null }, "The AI isn't available right now. Try again later."],
    [429, { detail: "Request was throttled." }, "You've asked for many comparisons in the last hour."],
    [403, { error_info: { status: 403, code: "feature_disabled", message: "off" } }, "Written comparisons are turned off on the platform."],
  ])("AI answers %s: says so, the table stays", async (status, body, text) => {
    show({ narrative: () => HttpResponse.json(body, { status }) });
    await write();
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Alpha" })).toBeInTheDocument();
  });

  it("asks in the reader's language and marks the sentences with it (backend s51, FBG-149)", async () => {
    const { asked } = show({ locale: "ur", narrative: () => HttpResponse.json({ narrative: { ...NARRATIVE, language: "ur", sentences: [{ text: "مکان A سستا ہے۔", cells: ["A.price"] }] } }) });
    fireEvent.click(await screen.findByRole("button", { name: "موازنہ لکھیں" }));
    const sentence = await screen.findByText("مکان A سستا ہے۔");
    expect(sentence).toHaveAttribute("lang", "ur");
    expect(sentence).toHaveAttribute("dir", "rtl");
    expect(asked.lang).toEqual(["ur"]);
  });

  it("nothing usable written; and a listing gone since: no letters on the wrong columns", async () => {
    let answer: object = { ...NARRATIVE, sentences: [] };
    const { asked } = show({ narrative: () => HttpResponse.json({ narrative: answer }) });
    await write();
    expect(await screen.findByText(/wrote nothing that the table supports/)).toBeInTheDocument();
    answer = { ...NARRATIVE, listings: { A: B, B: C } };
    fireEvent.click(screen.getByRole("button", { name: "Write again" }));
    expect(await screen.findByText(/The listings changed/)).toBeInTheDocument();
    expect(screen.queryByText(/10,000,000 less/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    expect(await screen.findByRole("button", { name: "Write a comparison" })).toBeInTheDocument();
    expect(asked.compare).toHaveLength(2);
  });

  it("too few chosen, or left: leads to the search", async () => {
    const few = show({ ids: A });
    expect(await screen.findByText("Choose listings to compare")).toBeInTheDocument();
    expect(few.asked.compare).toHaveLength(0);
    expect(few.container.querySelector(`a[href="/w/${TEST_ORG_ID}/listings/search?compare=${A}"]`)).toBeTruthy();
    few.unmount();
    show({ compare: () => HttpResponse.json({ detail: "x" }, { status: 404 }) });
    expect(await screen.findByText("These listings can't be compared any more")).toBeInTheDocument();
  });

  it("a failure can be tried again; refused without the capability", async () => {
    let n = 0;
    const view = show({ compare: () => (n++ === 0 ? HttpResponse.json({ detail: "x" }, { status: 500 }) : HttpResponse.json(COMPARISON)) });
    fireEvent.click(await screen.findByRole("button", { name: /again|retry/i }));
    expect(await screen.findByRole("link", { name: "Alpha" })).toBeInTheDocument();
    view.unmount();
    const none = renderWithProviders(<CompareListingsPage orgId={TEST_ORG_ID} />, { session: makeSession({ account: "client" }), orgId: TEST_ORG_ID });
    expect(await none.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(none.queryByText("Compare listings")).toBeNull();
  });
});
