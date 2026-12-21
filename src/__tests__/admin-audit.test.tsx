/**
 * FE-ADMIN-020 property audits (SCR-ADM-046) and audit benchmarks (SCR-ADM-045) against pakpropai@fdd14d2
 * `apps/audit/views.py`: list, PDF state without a download (FBG-133), benchmark add / edit (changed fields only) /
 * delete, the form's checks, 409 under the area field, states.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { AuditsPage, BenchmarksPage } from "@/features/admin";
import { benchmarkChanges, checkBenchmark, type AuditBenchmark, type BenchmarkInput } from "@/features/admin/audit-api";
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
  usePathname: () => "/admin/audit/benchmarks",
  useSearchParams: () => mockSearch,
}));
beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = new URLSearchParams();
});

const ops = makeSession({ account: "admin", platformRole: "ops_admin" });
const render = (ui: React.ReactElement) => renderWithProviders(<ToastProvider>{ui}</ToastProvider>, { session: ops });

const audit = (id: number, extra = {}) => ({
  id, phone: "+923001112222", city: "lahore", location: "DHA Phase 6", property_type: "house", area_size: 10, area_unit: "marla",
  estimated_value: 45_000_000, currency: "PKR", risk_score: 3, investment_grade: "A", liquidity_score: 7, has_pdf: true,
  created_at: "2026-12-09T10:00:00Z", ...extra,
});

const bench = (id: number, extra: Partial<AuditBenchmark> = {}): AuditBenchmark => ({
  id, country: "PK", city: "lahore", location_key: "dha", price_per_unit_min: 4_000_000, price_per_unit_max: 6_000_000, size_unit: "marla",
  currency: "PKR", yield_pct: 4.5, appr_pct: 8, liq_months: 4, approved: true, is_active: true, updated_at: "2026-12-01T10:00:00Z", ...extra,
});

describe("property audits", () => {
  it("lists audits with grade words; a made PDF is a download link to the backend (FBG-133); no axe violations", async () => {
    server.use(http.get(apiUrl("/audit/"), () => HttpResponse.json([audit(1), audit(2, { has_pdf: false, investment_grade: "D", risk_score: 8, phone: "" })])));
    const view = render(<AuditsPage />);
    expect(await screen.findByRole("heading", { level: 1, name: "Property audits" })).toBeInTheDocument();
    expect((await screen.findAllByText("A · Excellent")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("D · Poor").length).toBeGreaterThan(0);
    const links = screen.getAllByRole("link", { name: "Download PDF of audit 1 (opens in a new tab)" });
    expect(links.length).toBeGreaterThan(0);
    expect(links[0]).toHaveAttribute("href", expect.stringMatching(/\/api\/v1\/audit\/download\/1\/$/));
    expect(links[0]).toHaveAttribute("target", "_blank");
    expect(screen.queryByRole("link", { name: /audit 2/ })).not.toBeInTheDocument();
    expect(screen.getAllByText("No PDF").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Audit benchmarks" })).toHaveAttribute("href", "/admin/audit/benchmarks");
    expect(await axe(view.container)).toHaveNoViolations();
  });

  it("empty and error states", async () => {
    server.use(http.get(apiUrl("/audit/"), () => HttpResponse.json([])));
    const first = render(<AuditsPage />);
    expect(await screen.findByText("No property audits yet")).toBeInTheDocument();
    first.unmount();
    server.use(http.get(apiUrl("/audit/"), () => apiError(500, "server.error", "Something broke.")));
    render(<AuditsPage />);
    expect(await screen.findByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});

describe("benchmark helpers", () => {
  const ok: BenchmarkInput = {
    country: "PK", city: "Lahore", location_key: "DHA", size_unit: "marla", currency: "pkr", price_per_unit_min: "4000000",
    price_per_unit_max: "6000000", yield_pct: "4.5", appr_pct: "-2", liq_months: "4", approved: "unknown", is_active: true,
  };
  it("checks like the backend should", () => {
    expect(checkBenchmark(ok, true)).toEqual({});
    expect(checkBenchmark({ ...ok, city: " ", location_key: "", price_per_unit_min: "1.5", price_per_unit_max: "", yield_pct: "abc", appr_pct: "120", liq_months: "-1", currency: "PK" }, true)).toEqual({
      city: "required", location_key: "required", price_per_unit_min: "whole", price_per_unit_max: "required", yield_pct: "number", appr_pct: "percent", liq_months: "whole", currency: "currency",
    });
    expect(checkBenchmark({ ...ok, price_per_unit_min: "7000000" }, true)).toEqual({ price_per_unit_max: "minMax" });
    // The backend's ranges (s50, FBG-133): yield 0–100, appreciation −100–100, up to 600 months.
    expect(checkBenchmark({ ...ok, yield_pct: "-1", appr_pct: "-50", liq_months: "601" }, true)).toEqual({ yield_pct: "yield", liq_months: "months" });
    expect(checkBenchmark({ ...ok, city: "" }, false)).toEqual({});
  });
  it("an edit sends only what changed", () => {
    const b = bench(1);
    const v: BenchmarkInput = { ...ok, city: "lahore", location_key: "dha", currency: "PKR", yield_pct: "5", appr_pct: "8", approved: "yes" };
    expect(benchmarkChanges(b, v)).toEqual({ yield_pct: 5 });
  });
});

describe("audit benchmarks", () => {
  function mockBenchmarks(rows: AuditBenchmark[]) {
    let data = [...rows];
    const calls: Array<{ method: string; path: string; body?: unknown }> = [];
    server.use(
      http.get(apiUrl("/audit/benchmarks/"), () => HttpResponse.json(data)),
      http.post(apiUrl("/audit/benchmarks/"), async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        calls.push({ method: "POST", path: "", body });
        if (data.some((b) => b.city === body.city && b.location_key === body.location_key && b.country === body.country))
          return apiError(409, "audit.benchmark_exists", "A benchmark for this country + city + location_key already exists.");
        const row = bench(99, body as Partial<AuditBenchmark>);
        data.push(row);
        return HttpResponse.json(row, { status: 201 });
      }),
      http.patch(apiUrl("/audit/benchmarks/:id/"), async ({ request, params }) => {
        const body = (await request.json()) as Record<string, unknown>;
        calls.push({ method: "PATCH", path: String(params.id), body });
        data = data.map((b) => (String(b.id) === params.id ? { ...b, ...body } : b));
        return HttpResponse.json(data.find((b) => String(b.id) === params.id));
      }),
      http.delete(apiUrl("/audit/benchmarks/:id/"), ({ params }) => {
        calls.push({ method: "DELETE", path: String(params.id) });
        data = data.filter((b) => String(b.id) !== params.id);
        return new HttpResponse(null, { status: 204 });
      }),
      http.get(apiUrl("/markets/"), () => HttpResponse.json({ count: 2, results: [{ code: "PK", name: "Pakistan", default_currency: "PKR", default_area_unit: "marla" }, { code: "AE", name: "United Arab Emirates", default_currency: "AED", default_area_unit: "sqft" }] })),
    );
    return calls;
  }

  it("lists benchmarks with place words and price per unit; filters by country; no axe violations", async () => {
    mockBenchmarks([bench(1), bench(2, { city: "default", location_key: "default", country: "AE", currency: "AED", size_unit: "sqft", approved: null, is_active: false })]);
    const view = render(<BenchmarksPage />);
    expect(await screen.findByRole("heading", { level: 1, name: "Audit benchmarks" })).toBeInTheDocument();
    expect((await screen.findAllByText("PKR 4,000,000–6,000,000 per marla")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Any city").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Whole city").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Not in use").length).toBeGreaterThan(0);
    expect(screen.getByText("How an audit picks a benchmark")).toBeInTheDocument();
    expect(await axe(view.container)).toHaveNoViolations();
    view.unmount();

    mockSearch = new URLSearchParams("country=AE");
    render(<BenchmarksPage />);
    await screen.findAllByText(/AED/);
    expect(screen.queryByText("PKR 4,000,000–6,000,000 per marla")).not.toBeInTheDocument();
  });

  it("adds a benchmark: local checks, the market's currency and unit by default, 409 under the area, then success", async () => {
    const calls = mockBenchmarks([bench(1)]);
    render(<BenchmarksPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Add a benchmark" }));
    const dialog = await screen.findByRole("dialog", { name: "Add a benchmark" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add benchmark" }));
    expect(await within(dialog).findAllByText("Enter a value.")).toHaveLength(6); // city, min, max, yield, appreciation, months
    expect(calls).toHaveLength(0);

    const fill = (label: string, value: string) => fireEvent.change(within(dialog).getByRole("textbox", { name: new RegExp(`^${label}`) }), { target: { value } });
    fill("City", "Lahore");
    fill("Area", "dha");
    fill("Lowest price per unit", "1000");
    fill("Highest price per unit", "2000");
    fill("Rental yield", "4");
    fill("Yearly appreciation", "6");
    fill("Months to sell", "3");
    fireEvent.click(within(dialog).getByRole("button", { name: "Add benchmark" }));
    expect(await within(dialog).findByText(/already has a benchmark/)).toBeInTheDocument();
    expect(calls[0]).toMatchObject({ method: "POST", body: { country: "PK", city: "lahore", location_key: "dha", currency: "PKR", size_unit: "marla", price_per_unit_min: 1000, approved: null, is_active: true } });

    fill("Area", "gulberg");
    fireEvent.click(within(dialog).getByRole("button", { name: "Add benchmark" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByText("Benchmark added: lahore · gulberg")).toBeInTheDocument();
  });

  it("edits only changed fields; deletes after confirming", async () => {
    const calls = mockBenchmarks([bench(1)]);
    render(<BenchmarksPage />);
    fireEvent.click((await screen.findAllByRole("button", { name: "Edit lahore dha" }))[0]!);
    const dialog = await screen.findByRole("dialog", { name: "Edit benchmark" });
    expect(within(dialog).queryByLabelText("City", { exact: false })).not.toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText("Months to sell", { exact: false }), { target: { value: "6" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(calls).toContainEqual({ method: "PATCH", path: "1", body: { liq_months: 6 } }));
    expect(await screen.findByText("Benchmark saved: lahore · dha")).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: "Delete lahore dha" })[0]!);
    const confirm = await screen.findByRole("dialog", { name: "Delete this benchmark?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Delete benchmark" }));
    await waitFor(() => expect(calls).toContainEqual({ method: "DELETE", path: "1" }));
    expect(await screen.findByText("No benchmarks yet")).toBeInTheDocument();
  });
});
