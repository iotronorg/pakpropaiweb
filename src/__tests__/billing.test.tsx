/**
 * FE-BILL-001…003 — SCR-ORG-110 Billing, SCR-ORG-111 Invoices, SCR-ORG-112 Checkout result against
 * pakpropai apps/billing/views.py after backend session 57 (FBG-170): membership scope, `/w` return URLs,
 * manual (PK) payments in `invoices/`, coded `billing.*` refusals.
 */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { BillingPage, CheckoutResultPage, InvoicesPage, priceFor, stripeRedirect, type BillingInvoice, type PlanCatalogue } from "@/features/billing";
import { ORG_NAV } from "@/components/layout/workspace/nav";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import type { OrgRole } from "@/lib/session/types";

let mockSearch = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  usePathname: () => "/w/org/billing",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

setupMswServer();

const CATALOGUE: PlanCatalogue = {
  current_plan: "basic",
  results: [
    { code: "trial", name: "Trial", limits: { max_agents: 2, max_inventory: 10, monthly_wa_tokens: 100 }, prices: [], upgradeable: false, contact_sales: false },
    { code: "basic", name: "Basic", limits: { max_agents: 5, max_inventory: 50, monthly_wa_tokens: 1000 }, prices: [{ currency: "PKR", amount: 4999, interval: "month", stripe: false }], upgradeable: true, contact_sales: false },
    { code: "professional", name: "Professional", limits: { max_agents: 20, max_inventory: 500, monthly_wa_tokens: 10000 }, prices: [{ currency: "PKR", amount: null, interval: "month", stripe: false }, { currency: "AED", amount: 499, interval: "month", stripe: true }], upgradeable: true, contact_sales: false },
    { code: "enterprise", name: "Enterprise", limits: { max_agents: null, max_inventory: null, monthly_wa_tokens: null }, prices: [], upgradeable: true, contact_sales: true },
  ],
};
const USAGE = {
  plan: "basic",
  limits: { max_agents: 5, max_inventory: 50, monthly_wa_tokens: 1000 },
  usage: { agents: { used: 5, limit: 5, remaining: 0 }, inventory: { used: 12, limit: 50, remaining: 38 }, wa_tokens: { used: 10, limit: null, remaining: null, period: "2026-12" } },
};

const as = (role: OrgRole) => makeSession({ account: "developer", role });
const render = (ui: React.ReactElement, role: OrgRole = "owner") =>
  renderWithProviders(<ToastProvider>{ui}</ToastProvider>, { session: as(role), orgId: TEST_ORG_ID });

function backend(over: { usage?: unknown; plans?: unknown } = {}) {
  server.use(
    http.get(apiUrl("/billing/usage/"), () => HttpResponse.json(over.usage ?? USAGE)),
    http.get(apiUrl("/billing/plans/"), () => HttpResponse.json(over.plans ?? CATALOGUE)),
  );
}

let redirect: jest.SpyInstance;
beforeEach(() => {
  mockSearch = "";
  redirect = jest.spyOn(stripeRedirect, "to").mockImplementation(() => {});
});
afterEach(() => redirect.mockRestore());

describe("priceFor", () => {
  it("uses the market currency, else the only price, else none — never converts", () => {
    const pro = CATALOGUE.results[2];
    expect(priceFor(pro, "AED")?.amount).toBe(499);
    expect(priceFor(pro, "GBP")).toBeNull();
    expect(priceFor(CATALOGUE.results[1], "AED")?.currency).toBe("PKR");
  });
});

describe("workspace nav", () => {
  it("billing is a built /w screen with no legacy fallback", () => {
    const item = ORG_NAV.find((i) => i.key === "billing")!;
    expect(item.ready).toBe(true);
    expect(item.legacy).toBeUndefined();
  });
});

describe("SCR-ORG-110 Billing", () => {
  it("shows the plan, meters, catalogue prices and 'to be announced' without inventing prices", async () => {
    backend();
    const { container } = render(<BillingPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByRole("heading", { name: "Current plan" })).toBeInTheDocument();
    const agents = await screen.findByRole("meter", { name: "Agents" });
    expect(agents).toHaveAttribute("aria-valuenow", "100");
    expect(screen.getByText("Limit reached")).toBeInTheDocument();
    expect(screen.getByText("10 (no limit)")).toBeInTheDocument();
    // The organization's market is unknown in the fixture → default market PK.
    expect(await screen.findAllByText("Price to be announced")).toHaveLength(2); // professional (PKR null), enterprise
    expect(screen.getByText(/PKR\s4,999/)).toBeInTheDocument();
    expect(screen.getByText("Free")).toBeInTheDocument();
    // Only plans above the current one can be chosen.
    expect(screen.queryByRole("button", { name: "Choose the Basic plan" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose the Professional plan" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose the Enterprise plan" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Invoices" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/billing/invoices`);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("goes to Stripe Checkout with an Idempotency-Key, reused for a second try of the same plan", async () => {
    backend();
    const keys: (string | null)[] = [];
    const bodies: unknown[] = [];
    server.use(
      http.post(apiUrl("/billing/checkout/"), async ({ request }) => {
        keys.push(request.headers.get("Idempotency-Key"));
        bodies.push(await request.json());
        return keys.length === 1 ? apiError(502, "billing.provider_error", "Payment provider error.") : HttpResponse.json({ checkout_url: "https://checkout.stripe.test/s" });
      }),
    );
    render(<BillingPage orgId={TEST_ORG_ID} />);
    fireEvent.click(await screen.findByRole("button", { name: "Choose the Professional plan" }));
    expect(await screen.findByText("The payment provider didn't answer. Please try again in a moment.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Choose the Professional plan" }));
    await waitFor(() => expect(redirect).toHaveBeenCalledWith("https://checkout.stripe.test/s"));
    expect(bodies).toEqual([{ plan: "professional" }, { plan: "professional" }]);
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
  });

  it("invoice markets (PK): asks for an invoice, keeps the request with the catalogue price, and withdraws it (UX-J11)", async () => {
    const REQUEST = { id: "r1", plan: "basic", status: "open", requested_at: "2026-12-17T09:00:00Z", requested_by_name: "Test User" };
    let open: typeof REQUEST | null = null;
    const PK = { ...USAGE, plan: "trial", gateway: "manual", has_subscription: false };
    server.use(
      http.get(apiUrl("/billing/usage/"), () => HttpResponse.json({ ...PK, invoice_request: open })),
      http.get(apiUrl("/billing/plans/"), () => HttpResponse.json({ ...CATALOGUE, current_plan: "trial" })),
      http.post(apiUrl("/billing/checkout/"), () => {
        open = REQUEST;
        return HttpResponse.json({ checkout_url: null, manual: true, plan: "basic", amount: 4999, currency: "PKR", request: REQUEST });
      }),
      http.delete(apiUrl("/billing/invoice-request/"), () => {
        open = null;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { unmount } = render(<BillingPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByRole("button", { name: "Ask for an invoice for the Basic plan" })).toBeInTheDocument();
    // No card subscription: no Manage subscription (it could only fail).
    expect(screen.queryByRole("button", { name: "Manage subscription" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ask for an invoice for the Basic plan" }));
    expect(await screen.findByText(/Basic plan requested on/)).toBeInTheDocument();
    expect(screen.getByText(/invoice for PKR\s4,999 \/ month/)).toBeInTheDocument();
    expect(redirect).not.toHaveBeenCalled();
    expect(screen.getByText("Requested")).toBeInTheDocument();
    unmount();

    // A reload still shows it.
    render(<BillingPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText(/Basic plan requested on/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Withdraw request" }));
    const confirm = await screen.findByRole("dialog", { name: "Withdraw the Basic plan request?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Withdraw request" }));
    await waitFor(() => expect(screen.queryByText(/Basic plan requested on/)).not.toBeInTheDocument());
  });

  it("back from a cancelled Stripe payment: says nothing was charged (UX-J11)", async () => {
    backend();
    mockSearch = "checkout=cancelled";
    render(<BillingPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("Payment cancelled")).toBeInTheDocument();
    expect(screen.getByText(/Nothing was charged and your plan hasn't changed/)).toBeInTheDocument();
  });

  it("a plan to be announced is never priced in the request", async () => {
    server.use(
      http.get(apiUrl("/billing/usage/"), () =>
        HttpResponse.json({ ...USAGE, gateway: "manual", invoice_request: { id: "r", plan: "professional", status: "open", requested_at: "2026-12-17T09:00:00Z", requested_by_name: null } }),
      ),
      http.get(apiUrl("/billing/plans/"), () => HttpResponse.json(CATALOGUE)),
    );
    render(<BillingPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText(/Professional plan requested on/)).toBeInTheDocument();
    expect(screen.getByText("We'll send you an invoice. The plan starts as soon as your payment is recorded.")).toBeInTheDocument();
  });

  it("manage subscription opens the portal when there is a subscription; a refusal is explained", async () => {
    backend({ usage: { ...USAGE, gateway: "stripe", has_subscription: true } });
    let n = 0;
    server.use(
      http.post(apiUrl("/billing/portal/"), () =>
        ++n === 1 ? apiError(400, "billing.no_subscription", "No subscription.") : HttpResponse.json({ url: "https://billing.stripe.test/p" }),
      ),
    );
    render(<BillingPage orgId={TEST_ORG_ID} />);
    fireEvent.click(await screen.findByRole("button", { name: "Manage subscription" }));
    expect(await screen.findByText(/There is no card subscription to manage/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Manage subscription" }));
    await waitFor(() => expect(redirect).toHaveBeenCalledWith("https://billing.stripe.test/p"));
  });

  it("agents and other roles without billing.manage see why, and nothing is requested", async () => {
    const calls: string[] = [];
    server.use(http.get(apiUrl("/billing/*"), ({ request }) => (calls.push(request.url), HttpResponse.json({}))));
    render(<BillingPage orgId={TEST_ORG_ID} />, "agent");
    expect(await screen.findByText("Only owners and admins manage billing")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Manage subscription" })).not.toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it("org admins manage billing too; failures show a retry", async () => {
    server.use(
      http.get(apiUrl("/billing/usage/"), () => apiError(500, "server_error", "Boom")),
      http.get(apiUrl("/billing/plans/"), () => HttpResponse.json(CATALOGUE)),
    );
    render(<BillingPage orgId={TEST_ORG_ID} />, "org_admin");
    expect(await screen.findByRole("button", { name: /try again/i })).toBeInTheDocument();
  });

  it("renders in Arabic (RTL copy present)", async () => {
    backend();
    renderWithProviders(
      <ToastProvider>
        <BillingPage orgId={TEST_ORG_ID} />
      </ToastProvider>,
      { session: as("owner"), orgId: TEST_ORG_ID, locale: "ar" },
    );
    expect(await screen.findByRole("heading", { name: "الخطة الحالية" })).toBeInTheDocument();
  });
});

const MANUAL: BillingInvoice = {
  id: "11111111-1111-4111-8111-111111111111", source: "manual", number: "TRX-2", plan: "professional",
  amount_due: 999900, amount_paid: 999900, currency: "PKR", status: "paid", created: 1765411200,
  period_start: "2026-12-11", period_end: "2027-01-11", hosted_invoice_url: null, invoice_pdf: null,
};
const STRIPE: BillingInvoice = {
  id: "in_1", source: "stripe", number: "A-0001", plan: null, amount_due: 1500, amount_paid: 1500, currency: "GBP",
  status: "open", created: 1762819200, period_start: null, period_end: null, hosted_invoice_url: "https://invoice.stripe.test/i", invoice_pdf: "https://invoice.stripe.test/i.pdf",
};

describe("SCR-ORG-111 Invoices", () => {
  it("lists manual and Stripe payments with amounts from minor units and a document link", async () => {
    server.use(http.get(apiUrl("/billing/invoices/"), () => HttpResponse.json({ invoices: [MANUAL, STRIPE] })));
    const { container } = render(<InvoicesPage orgId={TEST_ORG_ID} />);
    const rows = await screen.findAllByRole("row");
    expect(rows).toHaveLength(3);
    const manual = within(rows[1]);
    expect(manual.getByText("TRX-2")).toBeInTheDocument();
    expect(manual.getByText(/Professional plan, /)).toBeInTheDocument();
    expect(manual.getByText(/PKR\s9,999/)).toBeInTheDocument();
    expect(manual.getByText("Paid")).toBeInTheDocument();
    expect(manual.getByText("Receipt by email")).toBeInTheDocument();
    const stripe = within(rows[2]);
    expect(stripe.getByText("Due")).toBeInTheDocument();
    expect(stripe.getByText(/GBP\s15/)).toBeInTheDocument();
    expect(stripe.getByRole("link", { name: /Open/ })).toHaveAttribute("href", "https://invoice.stripe.test/i.pdf");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("pages over long lists and shows an empty state", async () => {
    const many = Array.from({ length: 25 }, (_, i) => ({ ...MANUAL, id: `id-${i}`, number: `TRX-${i}` }));
    server.use(http.get(apiUrl("/billing/invoices/"), () => HttpResponse.json({ invoices: many })));
    const { unmount } = render(<InvoicesPage orgId={TEST_ORG_ID} />);
    expect(await screen.findAllByRole("row")).toHaveLength(21);
    expect(screen.getByText(/1–20 of 25/)).toBeInTheDocument();
    unmount();
    server.use(http.get(apiUrl("/billing/invoices/"), () => HttpResponse.json({ invoices: [] })));
    render(<InvoicesPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("No payments yet")).toBeInTheDocument();
  });
});

describe("SCR-ORG-112 Checkout result", () => {
  it("confirms the plan once the backend reports it", async () => {
    mockSearch = "?plan=basic";
    backend();
    render(<CheckoutResultPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("You're on the Basic plan")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to billing" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/billing`);
  });

  it("waits for the webhook, reading the plan again until it changes", async () => {
    jest.useFakeTimers();
    try {
      mockSearch = "?plan=professional";
      let plan = "basic";
      server.use(http.get(apiUrl("/billing/usage/"), () => HttpResponse.json({ ...USAGE, plan })));
      render(<CheckoutResultPage orgId={TEST_ORG_ID} />);
      expect(await screen.findByText(/waiting for the payment provider to confirm the Professional plan/)).toBeInTheDocument();
      plan = "professional";
      await act(() => jest.advanceTimersByTimeAsync(3100));
      expect(await screen.findByText("You're on the Professional plan")).toBeInTheDocument();
      await act(() => jest.runOnlyPendingTimersAsync());
    } finally {
      jest.useRealTimers();
    }
  });

  it("an unknown plan in the URL doesn't poll", async () => {
    mockSearch = "?plan=gold";
    backend();
    render(<CheckoutResultPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText(/haven't had the confirmation yet/)).toBeInTheDocument();
  });
});
