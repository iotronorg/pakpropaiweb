/** FE-CRM-017 Offers against backend shapes (pakpropai@6b40a04 apps/leads/{offers,offer_views}.py). */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { OffersPage } from "@/features/offers";
import type { Offer, OfferDetail } from "@/features/offers/api";
import type { OrgRole } from "@/lib/session/types";
import { renderWithProviders } from "@/test/render";
import { formatMoney } from "@/lib/format";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

let mockSearch = "";
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => "/w/org/offers",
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

const LEAD = "11111111-1111-4111-8111-111111111111";
const offer = (id: string, extra: Partial<Offer> = {}): Offer => ({
  id, lead: LEAD, property: "p1", property_title: "3-bed house, DHA Phase 5", previous: null, party: "client", amount: 25_000_000, currency: "PKR",
  basis: "total", conditions: "", expires_at: null, status: "open", decided_at: null, decision_note: "", created_by_name: "Sara Agent",
  created_at: "2026-12-01T09:00:00Z", updated_at: "2026-12-01T09:00:00Z", ...extra,
});
/** PKR groups in lakh/crore. */
const pkr = (n: number, period?: "month") => formatMoney(n, "PKR", { period });
const SUMMARY = { open: 2, countered: 1, accepted: 0, rejected: 1, withdrawn: 0, expired: 1 };

function backend(rows: Offer[], { count = rows.length, detail }: { count?: number; detail?: OfferDetail } = {}) {
  const calls: { list: string[]; summary: string[]; posts: unknown[]; keys: (string | null)[]; decisions: unknown[] } = { list: [], summary: [], posts: [], keys: [], decisions: [] };
  server.use(
    http.get(apiUrl("/leads/offers/"), ({ request }) => {
      calls.list.push(new URL(request.url).searchParams.toString());
      return HttpResponse.json({ count, next: null, previous: null, results: rows });
    }),
    http.get(apiUrl("/leads/offers/summary/"), ({ request }) => {
      calls.summary.push(new URL(request.url).searchParams.toString());
      return HttpResponse.json(SUMMARY);
    }),
    http.get(apiUrl(`/leads/${LEAD}/`), () => HttpResponse.json({ id: LEAD, name: "Ali Khan" })),
    http.get(apiUrl("/properties/"), () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] })),
    ...(detail ? [http.get(apiUrl(`/leads/offers/${detail.id}/`), () => HttpResponse.json(detail))] : []),
    http.post(apiUrl("/leads/offers/"), async ({ request }) => {
      calls.posts.push(await request.json());
      calls.keys.push(request.headers.get("Idempotency-Key"));
      return HttpResponse.json(offer("new1"), { status: 201 });
    }),
  );
  return calls;
}
const opts = (role: OrgRole) => ({ session: makeSession({ role, account: role === "agent" ? "agent" : "developer" }), orgId: TEST_ORG_ID });
const open = (role: OrgRole = "owner") => renderWithProviders(<ToastProvider><OffersPage orgId={TEST_ORG_ID} /></ToastProvider>, opts(role));

describe("offers register", () => {
  it("uses the rows' lead_name (backend s51, FBG-156) and reads no lead for it", async () => {
    backend([offer("o1", { lead_name: "Bilal (typed by the team)" })]);
    let leadReads = 0;
    server.use(http.get(apiUrl(`/leads/${LEAD}/`), () => ((leadReads += 1), HttpResponse.json({ id: LEAD, name: "Ali Khan" }))));
    open();
    expect((await screen.findAllByRole("link", { name: "Bilal (typed by the team)" }))[0]).toHaveAttribute("href", `/w/${TEST_ORG_ID}/leads/${LEAD}`);
    await new Promise((r) => setTimeout(r, 50));
    expect(leadReads).toBe(0);
  });

  it("lists offers with their lead, listing and status, sums them up, and is accessible", async () => {
    const calls = backend([offer("o1"), offer("o2", { party: "counterparty", basis: "per_month", amount: 150_000, status: "accepted", property: null, property_title: null })]);
    const { container } = open();
    expect((await screen.findAllByRole("link", { name: "Ali Khan" }))[0]).toHaveAttribute("href", `/w/${TEST_ORG_ID}/leads/${LEAD}`);
    expect(screen.getAllByText(pkr(25_000_000)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(pkr(150_000, "month")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Owner / landlord side").length).toBeGreaterThan(0);
    expect(screen.getAllByText("No listing").length).toBeGreaterThan(0);
    // Closed without a deal = rejected + withdrawn + expired.
    const closed = screen.getByText("Closed without a deal").closest("div")!;
    await waitFor(() => expect(within(closed).getByText("2")).toBeInTheDocument());
    expect(calls.list).toEqual(["page=1"]);
    expect(calls.summary).toEqual([""]);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("filters by status and lead from the address, and pages", async () => {
    mockSearch = `status=open&lead=${LEAD}&page=2`;
    const calls = backend([offer("o1")], { count: 45 });
    open();
    await screen.findAllByText(pkr(25_000_000));
    expect(calls.list).toEqual([`status=open&lead=${LEAD}&page=2`]);
    expect(calls.summary).toEqual([`lead=${LEAD}`]);
    expect(await screen.findByText("Lead: Ali Khan")).toBeInTheDocument();
    expect(screen.getByText("21–40 of 45")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(mockReplace).toHaveBeenLastCalledWith(`/w/org/offers?status=open&lead=${LEAD}&page=3`, { scroll: false });
    fireEvent.click(screen.getByRole("button", { name: "Show offers on every lead" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/offers?status=open", { scroll: false });
  });

  it("refuses viewers and hides recording from no one who may record", async () => {
    backend([]);
    open("viewer");
    expect(screen.getByRole("heading", { level: 1, name: "You can't see offers" })).toBeInTheDocument();
  });

  it("shows the agent's own offers and lets them record", async () => {
    backend([]);
    open("agent");
    expect(await screen.findByText("Offers on the leads assigned to you.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Record offer" })).toBeInTheDocument();
    expect(await screen.findByText("No offers yet")).toBeInTheDocument();
  });
});

describe("negotiation drawer", () => {
  const first = offer("o1", { status: "countered", decided_at: "2026-12-02T09:00:00Z", conditions: "30% now, rest on transfer" });
  const counter = offer("o2", { previous: "o1", party: "counterparty", amount: 27_000_000, created_at: "2026-12-02T09:00:00Z" });

  it("shows the counter chain oldest first and decides the open offer with a note", async () => {
    mockSearch = "offer=o2";
    backend([counter], { detail: { ...counter, negotiation: [first, counter] } });
    let decided: unknown = null;
    server.use(
      http.post(apiUrl("/leads/offers/o2/decide/"), async ({ request }) => {
        decided = await request.json();
        return HttpResponse.json({ ...counter, status: "accepted" });
      }),
    );
    open();
    const sheet = await screen.findByRole("dialog", { name: "Offer negotiation" });
    expect(await within(sheet).findByText("2 offers in this negotiation")).toBeInTheDocument();
    const steps = within(sheet).getAllByRole("listitem");
    expect(steps[0]).toHaveTextContent("First offer");
    expect(steps[0]).toHaveTextContent("30% now, rest on transfer");
    expect(steps[1]).toHaveTextContent(pkr(27_000_000));
    expect(steps[1]).toHaveAttribute("aria-current", "true");
    fireEvent.click(within(sheet).getByRole("button", { name: "Accept" }));
    const confirm = await screen.findByRole("dialog", { name: "Accept this offer?" });
    fireEvent.change(within(confirm).getByLabelText("Note (optional)"), { target: { value: "Agreed on the phone" } });
    fireEvent.click(within(confirm).getByRole("button", { name: "Accept" }));
    await waitFor(() => expect(decided).toEqual({ status: "accepted", note: "Agreed on the phone" }));
    expect(await screen.findByText("Offer accepted")).toBeInTheDocument();
  });

  it("explains a 409 when the offer was decided meanwhile", async () => {
    mockSearch = "offer=o2";
    backend([counter], { detail: { ...counter, negotiation: [first, counter] } });
    server.use(
      http.post(apiUrl("/leads/offers/o2/decide/"), () => apiError(409, "offer.not_open", "This offer is expired.")),
    );
    open();
    const sheet = await screen.findByRole("dialog", { name: "Offer negotiation" });
    fireEvent.click(await within(sheet).findByRole("button", { name: "Reject" }));
    const confirm = await screen.findByRole("dialog", { name: "Reject this offer?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Reject" }));
    expect(await within(confirm).findByText(/decided or expired meanwhile/)).toBeInTheDocument();
  });

  it("has no actions on a closed negotiation or for someone who can't manage", async () => {
    mockSearch = "offer=o1";
    backend([first], { detail: { ...first, status: "accepted", negotiation: [{ ...first, status: "accepted" }] } });
    open();
    const sheet = await screen.findByRole("dialog", { name: "Offer negotiation" });
    expect(await within(sheet).findByText(/This negotiation is closed/)).toBeInTheDocument();
    expect(within(sheet).queryByRole("button", { name: "Accept" })).not.toBeInTheDocument();
  });

  it("counters from the other side, keeping listing, currency and basis", async () => {
    mockSearch = "offer=o2";
    const calls = backend([counter], { detail: { ...counter, negotiation: [first, counter] } });
    open();
    const sheet = await screen.findByRole("dialog", { name: "Offer negotiation" });
    fireEvent.click(await within(sheet).findByRole("button", { name: "Counter" }));
    const form = await screen.findByRole("dialog", { name: "Record a counter-offer" });
    expect(within(form).getByText("A counter-offer comes from the other side.")).toBeInTheDocument();
    fireEvent.change(within(form).getByLabelText(/Amount/), { target: { value: "26000000" } });
    fireEvent.click(within(form).getByRole("button", { name: "Record counter-offer" }));
    await waitFor(() => expect(calls.posts).toHaveLength(1));
    expect(calls.posts[0]).toEqual({ lead: LEAD, amount: 26_000_000, currency: "PKR", party: "client", basis: "total", previous: "o2" });
    expect(calls.keys[0]).toBeTruthy();
  });
});

describe("record an offer", () => {
  it("records one for the lead in the address and refuses a missing amount first", async () => {
    mockSearch = `lead=${LEAD}&new=1`;
    const calls = backend([]);
    open();
    const form = await screen.findByRole("dialog", { name: "Record an offer" });
    fireEvent.click(within(form).getByRole("button", { name: "Record offer" }));
    expect(await within(form).findByText("Enter a whole amount above zero.")).toBeInTheDocument();
    expect(calls.posts).toHaveLength(0);
    fireEvent.change(within(form).getByLabelText(/Amount/), { target: { value: "24,500,000" } });
    fireEvent.change(within(form).getByLabelText("Conditions"), { target: { value: "  Cash buyer  " } });
    fireEvent.click(within(form).getByRole("button", { name: "Record offer" }));
    await waitFor(() => expect(calls.posts).toHaveLength(1));
    expect(calls.posts[0]).toEqual({ lead: LEAD, amount: 24_500_000, currency: "PKR", party: "client", basis: "total", conditions: "Cash buyer" });
    await waitFor(() => expect(mockReplace).toHaveBeenLastCalledWith(`/w/org/offers?lead=${LEAD}&offer=new1`, { scroll: false }));
  });

  it("puts backend refusals on their fields", async () => {
    mockSearch = `lead=${LEAD}&new=1`;
    backend([]);
    server.use(http.post(apiUrl("/leads/offers/"), () => apiError(400, "validation_error", "Invalid input.", { expires_at: ["Between now and a year ahead."] })));
    open();
    const form = await screen.findByRole("dialog", { name: "Record an offer" });
    fireEvent.change(within(form).getByLabelText(/Amount/), { target: { value: "1000" } });
    fireEvent.click(within(form).getByRole("button", { name: "Record offer" }));
    expect(await within(form).findByText("Between now and a year ahead.")).toBeInTheDocument();
  });
});
