/**
 * FE-ADMIN-018 billing (SCR-ADM-041) against pakpropai `apps/billing/{admin_views,manual}.py`: the paged invoice
 * list and its filters, an organization's billing state, recording a payment (checks, review, Stripe, duplicate
 * reference, unknown outcome), the note, states.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { BillingPage } from "@/features/admin";
import { checkPayment, expectedPeriod, invoiceParams, paymentBody, readInvoiceFilters, type PaymentInput } from "@/features/admin/billing-api";
import { makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});

let mockSearch = new URLSearchParams();
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => "/admin/billing",
  useSearchParams: () => mockSearch,
}));

const ORG = "11111111-2222-4333-8444-555555555555";
const invoice = (id: string, extra = {}) => ({
  id, organization_id: ORG, organization_name: "Crescent Homes", plan: "professional", amount: "250000.00", currency: "PKR", reference: `TRF-${id}`,
  period_start: "2026-12-01", period_end: "2027-01-01", paid_at: "2026-12-01T10:00:00Z", recorded_by_name: "Bilal", note: "", created_at: "2026-12-02T10:00:00Z", ...extra,
});
const orgState = (extra = {}) => ({
  organization_id: ORG, name: "Crescent Homes", plan: "basic", market: "PK", gateway: "manual", currency: "PKR",
  subscription: { plan: "basic", status: "active", current_period_end: "2099-01-15T00:00:00Z", cancel_at_period_end: false, stripe: false }, invoices: [],
  limits: { max_agents: 5, max_inventory: null, monthly_wa_tokens: 1000 },
  usage: { agents: { used: 5, limit: 5, remaining: 0 }, inventory: { used: 12, limit: null, remaining: null }, wa_tokens: { used: 850, limit: 1000, remaining: 150, period: "2026-12" } }, ...extra,
});

let asked: URLSearchParams[] = [];
beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = new URLSearchParams();
  asked = [];
  server.use(
    http.get(apiUrl("/billing/admin/invoices/"), ({ request }) => {
      asked.push(new URL(request.url).searchParams);
      return HttpResponse.json({ count: 45, limit: 20, offset: 0, results: [invoice("1")] });
    }),
    http.get(apiUrl(`/billing/admin/organizations/${ORG}/`), () => HttpResponse.json(orgState())),
    http.get(apiUrl("/billing/admin/invoice-requests/"), () => HttpResponse.json([])),
    http.get(apiUrl("/organizations/"), () => HttpResponse.json({ count: 1, next: null, previous: null, results: [{ id: ORG, name: "Crescent Homes" }] })),
    http.get(apiUrl("/reports/revenue/"), () =>
      HttpResponse.json({ deals: { total: 5, locked: 2, released: 2, expired: 1, cancelled: 0, by_currency: { PKR: { total: 500000, avg: 125000, count: 4 } }, by_gateway: {}, by_channel: {}, trend: [] }, payments: { by_currency: {}, by_gateway: {}, trend: [] } }),
    ),
  );
});

const render = () => renderWithProviders(<ToastProvider><BillingPage /></ToastProvider>, { session: makeSession({ account: "admin", platformRole: "billing_admin" }) });
const input: PaymentInput = { org: ORG, plan: "basic", months: "3", amount: "75,000.50", currency: "pkr", reference: " TRF-9 ", paid: "2026-12-11", note: "" };

describe("helpers", () => {
  it("reads filters and turns local days into instants, the last day included", () => {
    expect(readInvoiceFilters(new URLSearchParams("org=x&from=2026-02-31&page=-2"))).toEqual({ org: "", from: "", to: "", page: 1 });
    const f = readInvoiceFilters(new URLSearchParams(`org=${ORG}&from=2026-12-01&to=2026-12-05&page=3`));
    expect(invoiceParams(f, "Asia/Karachi")).toEqual({ limit: 20, offset: 40, organization: ORG, from: "2026-11-30T19:00:00.000Z", to: "2026-12-05T19:00:00.000Z" });
  });

  it("checks a payment and builds its body", () => {
    expect(checkPayment(input, "2026-12-11")).toEqual({});
    expect(checkPayment({ ...input, org: "", plan: "trial", months: "25", amount: "0", currency: "₨", reference: " ", paid: "2026-12-12" }, "2026-12-11")).toEqual({
      org: "required", plan: "required", months: "months", amount: "amount", currency: "currency", reference: "required", paid: "future",
    });
    expect(checkPayment({ ...input, amount: "1.234" }, "2026-12-11")).toEqual({ amount: "amount" });
    const body = { organization_id: ORG, plan: "basic", months: 3, amount: "75000.50", currency: "PKR", reference: "TRF-9", note: "" };
    expect(paymentBody(input, "2026-12-11", "Asia/Karachi")).toEqual(body);
    expect(paymentBody({ ...input, paid: "2026-12-01" }, "2026-12-11", "Asia/Karachi")).toEqual({ ...body, paid_at: "2026-12-01T07:00:00.000Z" });
  });

  it("expects the period the backend sets: after an unexpired invoice-paid one, else from today; month ends kept", () => {
    const now = new Date("2027-01-31T10:00:00Z");
    const sub = { plan: "basic", status: "active", current_period_end: "2027-02-15T00:00:00Z", cancel_at_period_end: false, stripe: false };
    expect(expectedPeriod(null, 1, now)).toEqual({ start: "2027-01-31", end: "2027-02-28", continues: false });
    expect(expectedPeriod(sub, 12, now)).toEqual({ start: "2027-02-15", end: "2028-02-15", continues: true });
    expect(expectedPeriod({ ...sub, status: "cancelled" }, 1, now).continues).toBe(false);
    expect(expectedPeriod({ ...sub, current_period_end: "2027-01-01T00:00:00Z" }, 1, now).start).toBe("2027-01-31");
  });
});

describe("the page", () => {
  it("lists invoices and revenue; pages; no axe violations", async () => {
    const view = render();
    expect((await screen.findAllByText("Crescent Homes")).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/PKR.2,50,000/).length).toBeGreaterThan(0);
    expect(await screen.findByText("Cancelled deals")).toBeInTheDocument();
    expect(Object.fromEntries(asked[0]!)).toEqual({ limit: "20", offset: "0" });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(mockReplace).toHaveBeenCalledWith("/admin/billing?page=2");
    expect(await axe(view.container)).toHaveNoViolations();
  });

  it("one organization: its billing state, and the filter goes to the backend", async () => {
    mockSearch = new URLSearchParams(`org=${ORG}&page=2`);
    render();
    expect(await screen.findByRole("heading", { level: 3, name: "Crescent Homes" })).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("15 Jan 2099")).toBeInTheDocument();
    // Plan usage (FBG-168).
    expect(screen.getByText("5 of 5 · Limit reached")).toBeInTheDocument();
    expect(screen.getByText("12 (no limit)")).toBeInTheDocument();
    expect(screen.getByText("850 of 1,000 · Close to the limit")).toBeInTheDocument();
    expect(asked[0]!.get("organization")).toBe(ORG);
    expect(asked[0]!.get("offset")).toBe("20");
  });

  it("lists open invoice requests; Record payment starts with that organization and plan (UX-J11)", async () => {
    server.use(
      http.get(apiUrl("/billing/admin/invoice-requests/"), () =>
        HttpResponse.json([{ id: "r1", organization_id: ORG, organization_name: "Crescent Homes", plan: "professional", status: "open", requested_at: "2026-12-17T09:00:00Z", requested_by_name: "Olivia", currency: "PKR", amount: null }]),
      ),
    );
    render();
    const section = await screen.findByRole("region", { name: "Invoice request" });
    expect(within(section).getByText(/Crescent Homes/)).toBeInTheDocument();
    expect(section).toHaveTextContent(/Asked by Olivia on/);
    fireEvent.click(within(section).getByRole("button", { name: "Record a payment for Crescent Homes" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("combobox", { name: /Plan/ })).toHaveTextContent("Professional");
  });

  it("no open request: no section", async () => {
    render();
    expect(await screen.findAllByText("TRF-1")).not.toHaveLength(0);
    expect(screen.queryByRole("region", { name: /Invoice request/ })).not.toBeInTheDocument();
  });

  it("empty, error and unknown organization", async () => {
    server.use(http.get(apiUrl("/billing/admin/invoices/"), () => HttpResponse.json({ count: 0, limit: 20, offset: 0, results: [] })));
    const first = render();
    expect(await screen.findByText("No invoices yet")).toBeInTheDocument();
    first.unmount();
    mockSearch = new URLSearchParams(`org=${ORG}`);
    server.use(
      http.get(apiUrl("/billing/admin/invoices/"), () => apiError(500, "server", "x")),
      http.get(apiUrl(`/billing/admin/organizations/${ORG}/`), () => apiError(404, "not_found", "Not found.")),
    );
    render();
    expect(await screen.findByText("This organization doesn't exist.")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /try again/i })).toBeInTheDocument();
  });

  it("changes only the note of an invoice", async () => {
    let sent: unknown;
    server.use(
      http.patch(apiUrl("/billing/admin/invoices/1/"), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(invoice("1", { note: "Paid late" }));
      }),
    );
    render();
    fireEvent.click((await screen.findAllByRole("button", { name: "Details of invoice TRF-1" }))[0]!);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Bilal")).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/^Note/), { target: { value: " Paid late " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save note" }));
    expect((await screen.findAllByText("Note saved")).length).toBeGreaterThan(0);
    expect(sent).toEqual({ note: "Paid late" });
  });
});

describe("recording a payment", () => {
  async function open() {
    mockSearch = new URLSearchParams(`org=${ORG}`);
    render();
    await screen.findByRole("heading", { level: 3, name: "Crescent Homes" });
    fireEvent.click(screen.getByRole("button", { name: "Record a payment" }));
    return screen.findByRole("dialog");
  }
  async function fill(dialog: HTMLElement) {
    fireEvent.keyDown(within(dialog).getByRole("combobox", { name: /^Plan/ }), { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("option", { name: "Professional" }));
    fireEvent.change(within(dialog).getByLabelText(/^Amount received/), { target: { value: "250000" } });
    fireEvent.change(within(dialog).getByLabelText(/^Payment reference/), { target: { value: "TRF-9" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Review" }));
  }

  it("checks, reviews what will happen, then records", async () => {
    const posted: unknown[] = [];
    server.use(
      http.post(apiUrl("/billing/admin/invoices/"), async ({ request }) => {
        posted.push(await request.json());
        return HttpResponse.json(invoice("2"), { status: 201 });
      }),
    );
    const dialog = await open();
    fireEvent.click(within(dialog).getByRole("button", { name: "Review" }));
    expect((await within(dialog).findAllByText("Required.")).length).toBe(3);
    expect(within(dialog).getByLabelText(/^Currency/)).toHaveValue("PKR");
    await fill(dialog);
    expect(await within(dialog).findByText("This takes effect at once")).toBeInTheDocument();
    expect(within(dialog).getByText(/Its current Basic plan was paid until 15 Jan 2099/)).toBeInTheDocument();
    expect(posted).toEqual([]);
    expect(await axe(dialog)).toHaveNoViolations();
    fireEvent.click(within(dialog).getByRole("button", { name: "Record and activate" }));
    expect((await screen.findAllByText("Payment recorded. Crescent Homes is on the Professional plan.")).length).toBeGreaterThan(0);
    expect(posted).toEqual([{ organization_id: ORG, plan: "professional", months: 1, amount: "250000", currency: "PKR", reference: "TRF-9", note: "" }]);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(asked.length).toBeGreaterThan(1)); // the list is asked again
  });

  it("a reference already recorded is said under its field; what was typed stays", async () => {
    server.use(http.post(apiUrl("/billing/admin/invoices/"), () => apiError(409, "billing.invoice_duplicate", "Duplicate.")));
    const dialog = await open();
    await fill(dialog);
    fireEvent.click(await within(dialog).findByRole("button", { name: "Record and activate" }));
    expect(await within(dialog).findByText("A payment with this reference was already recorded.")).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/^Amount received/)).toHaveValue("250000");
  });

  it("a server failure doesn't claim that nothing was recorded", async () => {
    server.use(http.post(apiUrl("/billing/admin/invoices/"), () => apiError(500, "server", "x")));
    const dialog = await open();
    await fill(dialog);
    fireEvent.click(await within(dialog).findByRole("button", { name: "Record and activate" }));
    expect(await within(dialog).findByText("We don't know if it was recorded")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Record and activate" })).toBeEnabled();
  });

  it("refuses an organization that pays by Stripe", async () => {
    server.use(http.get(apiUrl(`/billing/admin/organizations/${ORG}/`), () => HttpResponse.json(orgState({ market: "AE", gateway: "stripe", currency: "AED" }))));
    const dialog = await open();
    expect(await within(dialog).findByText("This organization pays by Stripe")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Review" })).toBeDisabled();
  });
});
