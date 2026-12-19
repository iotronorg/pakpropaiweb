/**
 * FE-ANL-005 Reports (SCR-ORG-084), against `pakpropai@38f8bf6` `apps/reports/{views,exports}.py`: AI reports with a
 * listing picked from the organization's, CSV exports (owners and org admins; built when downloaded), the person's
 * reports with PDF links and CSV downloads, the organization's monthly reports.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ReportsPage } from "@/features/analytics";
import { checkExport, exportBody, exportFileName, safeFileUrl } from "@/features/reports/api";
import type { OrgRole } from "@/lib/session/types";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
const createObjectURL = jest.fn(() => "blob:csv");
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
  URL.createObjectURL = createObjectURL as unknown as typeof URL.createObjectURL;
  URL.revokeObjectURL = jest.fn();
  HTMLAnchorElement.prototype.click = jest.fn();
});

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  usePathname: () => `/w/${TEST_ORG_ID}/reports`,
  useSearchParams: () => new URLSearchParams(),
}));

const as = (role: OrgRole) => ({ ...makeSession({ account: "developer", role }), timeZone: "Asia/Karachi" });
const LISTING = "00000000-0000-4000-8000-0000000000a1";

const mineAsked: string[] = [];
function mocks({ exportStatus = 202 } = {}) {
  const posted: Array<Record<string, unknown>> = [];
  const downloads: string[] = [];
  const mine = [
    { id: "r1", report_type: "property_analysis", status: "ready", file_url: "https://files.example/r1.pdf", created_at: "2026-12-09T10:00:00Z", ready_at: "2026-12-09T10:01:00Z" },
    { id: "r2", report_type: "leads_csv", status: "ready", file_url: null, created_at: "2026-12-08T10:00:00Z", ready_at: "2026-12-08T10:00:00Z" },
    { id: "r3", report_type: "fraud_check", status: "failed", file_url: null, created_at: "2026-12-07T10:00:00Z", ready_at: null },
    { id: "r4", report_type: "tax_advisory", status: "ready", file_url: "javascript:alert(1)", created_at: "2026-12-06T10:00:00Z", ready_at: null },
  ];
  server.use(
    http.get(apiUrl("/reports/mine/"), ({ request }) => {
      mineAsked.push(new URL(request.url).searchParams.toString());
      return HttpResponse.json(mine);
    }),
    http.get(apiUrl("/reports/monthly/"), () =>
      HttpResponse.json([
        { id: "m1", organization: TEST_ORG_ID, period_start: "2026-11-01", period_end: "2026-11-30", status: "ready", pdf_url: "https://files.example/nov.pdf", created_at: "2026-12-01T00:10:00Z", ready_at: "2026-12-01T00:11:00Z" },
        { id: "m2", organization: TEST_ORG_ID, period_start: "2026-10-01", period_end: "2026-10-31", status: "failed", pdf_url: null, created_at: "2026-11-01T00:10:00Z", ready_at: null },
      ]),
    ),
    http.get(apiUrl("/properties/"), ({ request }) => {
      const q = new URL(request.url).searchParams.get("search") ?? "";
      const all = [{ id: LISTING, ref_no: "RT-1", title: "DHA house", location: "Phase 6", city: "Lahore" }, { id: "00000000-0000-4000-8000-0000000000a2", ref_no: "RT-2", title: "Gulberg shop", location: "", city: "Lahore" }];
      const results = all.filter((l) => l.title.toLowerCase().includes(q.toLowerCase()));
      return HttpResponse.json({ count: results.length, next: null, previous: null, results });
    }),
    http.post(apiUrl("/reports/generate/"), async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      posted.push(body);
      if (String(body.report_type).endsWith("_csv")) {
        if (exportStatus === 400) return apiError(400, "validation_error", "Enter a valid date.", { created_after: ["Enter a valid date."] });
        if (exportStatus !== 202) return apiError(exportStatus, "permission_denied", "Only the organization's owners and admins export its data.");
        return HttpResponse.json({ id: "x1", report_type: body.report_type, status: "ready", created_at: "2026-12-10T10:00:00Z", download: "/api/v1/reports/x1/download/" }, { status: 202 });
      }
      return HttpResponse.json({ id: "q1", report_type: body.report_type, status: "pending", created_at: "2026-12-10T10:00:00Z" }, { status: 202 });
    }),
    http.get(apiUrl("/reports/:id/download/"), ({ params }) => {
      downloads.push(String(params.id));
      if (params.id === "gone") return apiError(404, "not_found", "Report not found.");
      return new HttpResponse("id,name\n1,Ali\n", { headers: { "Content-Type": "text/csv" } });
    }),
  );
  return { posted, downloads };
}

describe("helpers", () => {
  it("export days: checked, UTC, last day included; file names; safe file addresses", () => {
    expect(checkExport({ type: "leads_csv", status: "", from: "2026-12-10", to: "2026-12-01" })).toEqual({ to: "order" });
    expect(checkExport({ type: "listings_csv", status: "", from: "x", to: "" })).toEqual({});
    // Days that don't exist are refused here: the backend fails on them (FBG-159).
    expect(checkExport({ type: "leads_csv", status: "", from: "2026-02-31", to: "2026-13-01" })).toEqual({ from: "day", to: "day" });
    expect(checkExport({ type: "leads_csv", status: "", from: "2024-02-29", to: "" })).toEqual({});
    expect(exportBody({ type: "leads_csv", status: "warm", from: "2026-12-01", to: "2026-12-31" })).toEqual({ report_type: "leads_csv", status: "warm", created_after: "2026-12-01", created_before: "2027-01-01" });
    expect(exportBody({ type: "listings_csv", status: "", from: "2026-12-01", to: "" })).toEqual({ report_type: "listings_csv" });
    // UX-AUD-117: the person's days, from their midnight (Karachi is UTC+5).
    expect(exportBody({ type: "leads_csv", status: "", from: "2026-12-01", to: "2026-12-31", timeZone: "Asia/Karachi" })).toEqual({
      report_type: "leads_csv", created_after: "2026-11-30T19:00:00.000Z", created_before: "2026-12-31T19:00:00.000Z",
    });
    expect(exportFileName("listings_csv", new Date(2026, 11, 9))).toBe("listings-20261209.csv");
    expect(safeFileUrl("javascript:alert(1)")).toBeNull();
    expect(safeFileUrl("/media/r.pdf")).toBeNull();
  });
});

describe("Reports page", () => {
  it("an owner asks for a property analysis of a listing picked from the organization's", async () => {
    const { posted } = mocks();
    const { container } = renderWithProviders(<ReportsPage orgId={TEST_ORG_ID} />, { session: as("owner"), orgId: TEST_ORG_ID });
    expect(screen.getByRole("heading", { level: 1, name: "Reports" })).toBeInTheDocument();
    expect(within(screen.getByRole("navigation", { name: "Analytics" })).getByRole("link", { name: "Reports" })).toHaveAttribute("aria-current", "page");

    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    expect(await screen.findByText("Required.")).toBeInTheDocument();
    expect(posted).toHaveLength(0);

    fireEvent.click(screen.getByRole("combobox", { name: /Listing/ }));
    fireEvent.click(await screen.findByRole("option", { name: /DHA house/ }));
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    expect(await screen.findByText("Property analysis requested. It will appear in the list when ready.")).toBeInTheDocument();
    expect(posted[0]).toEqual({ report_type: "property_analysis", property_id: LISTING });
    expect(await axe(container)).toHaveNoViolations();
  });

  it("lists the person's reports: PDFs open, CSV files download again, unsafe addresses are not links; monthly PDFs", async () => {
    const { downloads } = mocks();
    renderWithProviders(<ReportsPage orgId={TEST_ORG_ID} />, { session: as("owner"), orgId: TEST_ORG_ID });
    const mine = await screen.findByRole("table", { name: "Your reports" });
    await within(mine).findByText("Property analysis");
    const links = within(mine).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "https://files.example/r1.pdf");
    expect(within(mine).getByText("Failed")).toBeInTheDocument();
    fireEvent.click(within(mine).getByRole("button", { name: /Download.*Leads \(CSV\)/ }));
    await waitFor(() => expect(downloads).toEqual(["r2"]));
    expect(createObjectURL).toHaveBeenCalled();

    const monthly = await screen.findByRole("table", { name: "Monthly reports" });
    expect(await within(monthly).findByText("November 2026")).toBeInTheDocument();
    expect(within(monthly).getByRole("link", { name: /Open PDF.*November 2026/ })).toHaveAttribute("href", "https://files.example/nov.pdf");
    expect(within(monthly).getAllByRole("link")).toHaveLength(1);
    // Only those made in this organization (backend s51, FBG-142).
    expect(mineAsked.at(-1)).toBe(`organization=${TEST_ORG_ID}`);
  });

  it("the Reports tab is scrolled into view in the analytics strip, without moving keyboard focus (UX-AUD-115)", async () => {
    const rect = (left: number, right: number) => ({ left, right, top: 0, bottom: 0, width: right - left, height: 0, x: left, y: 0, toJSON: () => ({}) }) as DOMRect;
    const spy = jest.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      return this.tagName === "NAV" ? rect(0, 300) : this.getAttribute("aria-current") === "page" ? rect(380, 460) : rect(0, 0);
    });
    try {
      renderWithProviders(<ReportsPage orgId={TEST_ORG_ID} />, { session: as("owner"), orgId: TEST_ORG_ID });
      const tab = await screen.findByRole("link", { name: "Reports" });
      expect(tab).toHaveAttribute("aria-current", "page");
      expect(screen.getByRole("navigation", { name: "Analytics" }).scrollLeft).toBe(160);
      expect(document.activeElement).toBe(document.body);
    } finally {
      spy.mockRestore();
    }
  });

  it("owners export leads with a status and days; the file downloads at once", async () => {
    const { posted, downloads } = mocks();
    renderWithProviders(<ReportsPage orgId={TEST_ORG_ID} />, { session: as("org_admin"), orgId: TEST_ORG_ID });
    const form = screen.getByRole("form", { name: "Export data" });
    expect(within(form).getByText(/every download is recorded/)).toBeInTheDocument();
    fireEvent.change(within(form).getByLabelText("Created from"), { target: { value: "2026-12-01" } });
    fireEvent.change(within(form).getByLabelText("Created until"), { target: { value: "2026-12-09" } });
    fireEvent.click(within(form).getByRole("button", { name: "Download CSV" }));
    expect(await within(form).findByText("Leads downloaded. You can download it again from your reports.")).toBeInTheDocument();
    // The session's zone (Asia/Karachi): its midnights, last day included (UX-AUD-117).
    expect(posted[0]).toEqual({ report_type: "leads_csv", created_after: "2026-11-30T19:00:00.000Z", created_before: "2026-12-09T19:00:00.000Z" });
    expect(within(form).getAllByText("Days in Pakistan Standard Time. Leave empty for all.")).toHaveLength(2);
    expect(downloads).toEqual(["x1"]);
  });

  it("a refused export is explained", async () => {
    mocks({ exportStatus: 403 });
    renderWithProviders(<ReportsPage orgId={TEST_ORG_ID} />, { session: as("owner"), orgId: TEST_ORG_ID });
    fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));
    expect(await screen.findByText("Only the organization's owners and admins can export its data.")).toBeInTheDocument();
  });

  it("a day the backend refuses is marked on its field (backend s51, FBG-143)", async () => {
    mocks({ exportStatus: 400 });
    renderWithProviders(<ReportsPage orgId={TEST_ORG_ID} />, { session: as("owner"), orgId: TEST_ORG_ID });
    const form = screen.getByRole("form", { name: "Export data" });
    fireEvent.click(within(form).getByRole("button", { name: "Download CSV" }));
    expect(await within(form).findByText("Enter a date.")).toBeInTheDocument();
  });

  it("managers and viewers ask for reports but don't export data", async () => {
    mocks();
    renderWithProviders(<ReportsPage orgId={TEST_ORG_ID} />, { session: as("viewer"), orgId: TEST_ORG_ID });
    expect(screen.getByRole("heading", { name: "Generate a report" })).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Export data" })).toBeNull();
    expect(await screen.findByRole("table", { name: "Monthly reports" })).toBeInTheDocument();
  });

  it("agents and CRM operators are told", () => {
    renderWithProviders(<ReportsPage orgId={TEST_ORG_ID} />, { session: as("agent"), orgId: TEST_ORG_ID });
    expect(screen.getByRole("heading", { level: 1, name: "Reports aren't available to you" })).toBeInTheDocument();
  });
});
