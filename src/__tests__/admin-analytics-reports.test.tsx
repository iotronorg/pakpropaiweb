/**
 * FE-ADMIN-017 platform analytics (SCR-ADM-042) and reports (SCR-ADM-043): figures from every report, the period
 * sent to the backend, revenue only for billing, one organization's funnel, generating a report with local and
 * backend checks, and the generated reports list with its PDF link.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { AnalyticsPage, ReportsPage } from "@/features/admin";
import { breakdown, checkGenerate, generateBody } from "@/features/admin/reports-api";
import type { PlatformRole } from "@/lib/session/types";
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
  usePathname: () => "/admin/analytics",
  useSearchParams: () => mockSearch,
}));
beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = new URLSearchParams();
});

const staff = (role: PlatformRole) => makeSession({ account: "admin", platformRole: role });
const ORG = "11111111-2222-4333-8444-555555555555";

function reportMocks() {
  const seen: Record<string, string | null> = {};
  let revenueCalls = 0;
  server.use(
    http.get(apiUrl("/reports/leads/"), ({ request }) => {
      seen.leads = new URL(request.url).searchParams.get("period");
      return HttpResponse.json({ total: 40, avg_score: 55.5, hot_leads: 9, by_status: { new: 20, warm: 12, qualified: 8 }, by_intent: { buy: 30, rent: 10 }, by_source: { whatsapp: 35, web: 5 }, trend: [{ period: "2026-11-01", count: 4 }, { period: "2026-12-01", count: 6 }] });
    }),
    http.get(apiUrl("/reports/properties/"), () => HttpResponse.json({ total: 12, avg_ai_score: 71.2, installment_available: 3, by_type: { house: 8, plot: 4 }, by_legal_status: { verified: 10, pending: 2 }, by_risk_level: { low: 11, high: 1 }, by_city: { Lahore: 9, "": 3 }, trend: [] })),
    http.get(apiUrl("/reports/agents/"), () => HttpResponse.json({ count: 1, results: [{ id: 1, name: "Sara Ahmed", phone: "+923001234567", is_verified: true, total_leads: 10, closed_leads: 4, closed_deals: 2, rating: 4.5, primary_city: "Lahore" }] })),
    http.get(apiUrl("/reports/deals/"), () => HttpResponse.json({ total_locks: 5, completed: 2, expired: 1, disputed: 0, avg_confirm_hours: 3.5, by_status: { released: 2, locked: 2, expired: 1 }, by_gateway: { jazzcash: 5 } })),
    http.get(apiUrl("/reports/bot/"), () => HttpResponse.json({ total_messages: 300, inbound: 160, outbound: 140, total_sessions: 25, active_users_7d: 7, active_users_30d: 20, by_message_type: { text: 280, image: 20 }, daily_trend: [{ period: "2026-12-08", count: 30 }], trend: [] })),
    http.get(apiUrl("/reports/revenue/"), () => {
      revenueCalls += 1;
      return HttpResponse.json({ deals: { total: 5, locked: 2, released: 2, expired: 1, cancelled: 0, total_token_amount: 500100, avg_token_amount: 125000, by_currency: { PKR: { total: 500000, avg: 125000, count: 4 }, AED: { total: 100, avg: 100, count: 1 } }, by_gateway: {}, by_channel: { whatsapp: 5 }, trend: [] }, payments: { total_completed_amount: 250000, by_currency: { PKR: { total: 250000, count: 2 } }, by_gateway: { jazzcash: 2 }, trend: [] } });
    }),
    http.get(apiUrl("/reports/funnel/"), ({ request }) => {
      seen.org = new URL(request.url).searchParams.get("org");
      return HttpResponse.json({ stages: [{ stage: "Discover", count: 10, conversion: 100 }, { stage: "Qualify", count: 4, conversion: 40 }, { stage: "Transact", count: 1, conversion: 10 }], total_leads: 10, overall_conversion: 10 });
    }),
  );
  return { seen, revenue: () => revenueCalls };
}

describe("helpers", () => {
  it("breakdown most first without zeros; generate checks", () => {
    expect(breakdown({ a: 1, b: 3, c: 0 })).toEqual([{ key: "b", count: 3 }, { key: "a", count: 1 }]);
    const blank = { property_id: "", monthly_income: "", existing_emis: "", property_value: "", ownership_type: "filer" as const, holding_years: "", purchase_price: "" };
    expect(checkGenerate({ ...blank, report_type: "property_analysis" })).toEqual({ property_id: "required" });
    expect(checkGenerate({ ...blank, report_type: "fraud_check", property_id: "abc" })).toEqual({ property_id: "uuid" });
    expect(checkGenerate({ ...blank, report_type: "tax_advisory" })).toEqual({});
    expect(checkGenerate({ ...blank, report_type: "loan_eligibility", property_id: "x", property_value: "-1", existing_emis: "lots" })).toEqual({ monthly_income: "required", property_value: "amount", existing_emis: "optionalAmount" });
    expect(checkGenerate({ ...blank, report_type: "tax_advisory", holding_years: "2.5", purchase_price: "x" })).toEqual({ holding_years: "years", purchase_price: "optionalAmount" });
    // Only the chosen type's inputs, as numbers; blanks left out (FBG-130 typed body).
    expect(generateBody({ ...blank, report_type: "loan_eligibility", property_id: "p", monthly_income: "250000", property_value: "9000000" })).toEqual({ report_type: "loan_eligibility", monthly_income: 250000, property_value: 9000000 });
    expect(generateBody({ ...blank, report_type: "tax_advisory", ownership_type: "non_filer", purchase_price: "5000000", holding_years: "3" })).toEqual({ report_type: "tax_advisory", ownership_type: "non_filer", holding_years: 3, purchase_price: 5000000 });
  });
});

describe("analytics", () => {
  it("shows every report; the period goes to the backend; revenue hidden without billing", async () => {
    mockSearch = new URLSearchParams("period=monthly");
    const m = reportMocks();
    const { container } = renderWithProviders(<AnalyticsPage />, { session: staff("ops_admin") });
    expect(await screen.findByRole("heading", { level: 1, name: "Platform analytics" })).toBeInTheDocument();
    const status = await screen.findByRole("table", { name: "Leads by status" });
    expect(within(status).getByText("Warm")).toBeInTheDocument();
    expect(within(status).getByText("30%")).toBeInTheDocument();
    expect(m.seen.leads).toBe("monthly");
    expect(screen.getByRole("table", { name: "New leads, last 6 months" })).toBeInTheDocument();
    expect(screen.getByText("Being verified")).toBeInTheDocument();
    expect(screen.getByText("Not set")).toBeInTheDocument();
    const agents = await screen.findByRole("table", { name: "Agent performance" });
    expect(within(agents).getByText("Sara Ahmed")).toBeInTheDocument();
    expect(within(agents).getByText("40%")).toBeInTheDocument();
    expect(screen.getByText("3.5 h")).toBeInTheDocument();
    expect(screen.getByText("Choose an organization to see its funnel.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Revenue" })).not.toBeInTheDocument();
    expect(m.revenue()).toBe(0);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("billing admins see revenue; an organization in the address shows its funnel", async () => {
    mockSearch = new URLSearchParams(`org=${ORG}`);
    const m = reportMocks();
    renderWithProviders(<AnalyticsPage />, { session: staff("billing_admin") });
    expect(await screen.findByRole("heading", { name: "Revenue" })).toBeInTheDocument();
    // Each currency on its own row; the mixed total (500,100) is never shown (FBG-130).
    const byCurrency = await screen.findByRole("table", { name: "Amounts by currency" });
    const [, aed, pkr] = within(byCurrency).getAllByRole("row");
    expect(aed).toHaveTextContent("AED");
    expect(aed).toHaveTextContent("AED 100");
    expect(pkr).toHaveTextContent("PKR 5,00,000");
    expect(pkr).toHaveTextContent("PKR 2,50,000");
    expect(screen.queryByText(/500,100/)).not.toBeInTheDocument();
    const funnel = await screen.findByRole("table", { name: "Sales funnel" });
    expect(within(funnel).getByText("Transact")).toBeInTheDocument();
    expect(m.seen.org).toBe(ORG);
    expect(screen.getByText("Overall conversion: 10%")).toBeInTheDocument();
  });

  it("a failed report offers a retry without hiding the others", async () => {
    reportMocks();
    server.use(http.get(apiUrl("/reports/bot/"), () => apiError(500, "server_error", "Boom.")));
    renderWithProviders(<AnalyticsPage />, { session: staff("super_admin") });
    expect(await screen.findByText("Sara Ahmed")).toBeInTheDocument();
    expect(await screen.findAllByRole("button", { name: /try again|retry/i })).toHaveLength(1);
  });
});

describe("reports", () => {
  it("generates a report after local checks; backend 404 under the field; list with PDF link", async () => {
    const posted: unknown[] = [];
    let answer: "missing" | "ok" = "missing";
    server.use(
      http.get(apiUrl("/reports/mine/"), () =>
        HttpResponse.json([
          { id: "r1", report_type: "fraud_check", status: "ready", file_url: "https://res.example.com/r1.pdf", created_at: "2026-12-08T10:00:00Z", ready_at: "2026-12-08T10:01:00Z" },
          { id: "r2", report_type: "tax_advisory", status: "generating", file_url: null, created_at: "2026-12-09T10:00:00Z", ready_at: null },
        ]),
      ),
      http.post(apiUrl("/reports/generate/"), async ({ request }) => {
        posted.push(await request.json());
        if (answer === "missing") return HttpResponse.json({ detail: "Property not found." }, { status: 404 });
        return HttpResponse.json({ id: "r3", report_type: "property_analysis", status: "pending", created_at: "2026-12-09T11:00:00Z" }, { status: 202 });
      }),
    );
    const { container } = renderWithProviders(<ReportsPage />, { session: staff("ops_admin") });
    const list = await screen.findByRole("table", { name: "Your reports" });
    expect(await within(list).findByRole("link", { name: /Download PDF/ })).toHaveAttribute("href", "https://res.example.com/r1.pdf");
    expect(within(list).getByText("Being made")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    expect(await screen.findByText("Required.")).toBeInTheDocument();
    expect(posted).toHaveLength(0);
    fireEvent.change(screen.getByRole("textbox", { name: /Listing id/ }), { target: { value: ORG } });
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    expect(await screen.findByText(/No listing with this id/)).toBeInTheDocument();
    expect(posted[0]).toEqual({ report_type: "property_analysis", property_id: ORG });
    answer = "ok";
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    expect(await screen.findByText("Property analysis requested. It will appear in the list when ready.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("textbox", { name: /Listing id/ })).toHaveValue(""));
  });
});
