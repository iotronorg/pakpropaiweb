/**
 * FE-ADMIN-007 system and audit pages (SCR-ADM-035, 036, 038, 039): configuration saves only what changed,
 * keeps secrets unless replaced and confirms frozen modules; circuits reset after confirming; security events
 * and the audit trail filter through the address and check their chains; personal details open on request.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { AdminShell, AuditEventsPage, ConfigPage, SecurityEventsPage, SlaPage } from "@/features/admin";
import { auditQuery, circuitRows, configChanges, readAuditFilters, readConfig, readSecurityFilters, SECRET_SET } from "@/features/admin/system-api";
import type { SlaStatus } from "@/lib/api/generated/model/slaStatus";
import type { PlatformRole } from "@/lib/session/types";
import { makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});

let mockPath = "/admin/system/config";
let mockSearch = new URLSearchParams();
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => mockPath,
  useSearchParams: () => mockSearch,
}));
beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = new URLSearchParams();
});

const staff = (role: PlatformRole) => makeSession({ account: "admin", platformRole: role });
const ORG = "11111111-2222-4333-8444-555555555555";

const CONFIG = {
  feature_property_search: "true",
  feature_tax_advice: "false",
  feature_deal_lock: "false",
  wa_access_token: SECRET_SET,
  wa_app_secret: "",
  wa_phone_number_id: "123",
  deal_lock_min_amount: "0",
  deal_lock_max_amount: "0",
  brand_new_key: "x",
  ai_backend: "local",
  gemini_model: "gemini-2.5-flash-lite",
  base_url: "https://api.example.test",
  setup_complete: false,
  missing_required: ["gemini_api_key"],
  sources: { feature_property_search: "db", wa_phone_number_id: "env", ai_backend: "env", gemini_model: "default", base_url: "env", odd: "elsewhere" },
  read_only: ["ai_backend", "gemini_model"],
};

describe("helpers", () => {
  it("config: unknown keys go to 'other'; only changes are sent; empty secrets are kept", () => {
    const c = readConfig(CONFIG);
    expect(c.setupComplete).toBe(false);
    expect(c.missingRequired).toEqual(["gemini_api_key"]);
    expect(c.groups.map((g) => g.id)).toEqual(["flags", "whatsapp", "ai", "payments", "other"]);
    // sources and read_only are read, not shown as settings (FBG-124).
    expect(c.groups.find((g) => g.id === "other")!.fields.map((f) => f.key)).toEqual(["brand_new_key"]);
    expect(c.sources).toEqual({ feature_property_search: "db", wa_phone_number_id: "env", ai_backend: "env", gemini_model: "default", base_url: "env" });
    expect(c.readOnly).toEqual(["ai_backend", "gemini_model"]);
    const ai = c.groups.find((g) => g.id === "ai")!.fields;
    expect(configChanges(ai, c.values, { ai_backend: "gemini", base_url: "https://x.test" }, c.readOnly)).toEqual({ base_url: "https://x.test" });
    const wa = c.groups.find((g) => g.id === "whatsapp")!.fields;
    expect(configChanges(wa, c.values, { wa_access_token: "", wa_phone_number_id: "123" })).toEqual({});
    expect(configChanges(wa, c.values, { wa_access_token: " new ", wa_phone_number_id: " 456 " })).toEqual({ wa_access_token: "new", wa_phone_number_id: "456" });
  });

  it("circuits open first; filters are checked; audit paging by offset", () => {
    const s = { circuits: { b: "CLOSED", a: "HALF_OPEN", c: "OPEN" }, outages: { c: { is_open: true, error_rate: 0.6, updated_at: "2026-12-07T09:00:00.250000+00:00" }, a: { is_open: false, error_rate: 0, updated_at: "" } }, queue_isolation: { isolated_orgs: [], total_monitored: 3 }, as_of: "" } as unknown as SlaStatus;
    expect(circuitRows(s).map((r) => [r.service, r.errorRate, r.since])).toEqual([["c", 0.6, "2026-12-07T09:00:00.250Z"], ["a", null, null], ["b", null, null]]);
    expect(readSecurityFilters(new URLSearchParams("type=auth_failure&ip=10.0.0.1&org=nope&page=3"))).toEqual({ type: "auth_failure", ip: "10.0.0.1", org: "", page: 3 });
    expect(readSecurityFilters(new URLSearchParams("type=odd&ip=<script>"))).toEqual({ type: "", ip: "", org: "", page: 1 });
    const f = readAuditFilters(new URLSearchParams(`category=privacy&from=2026-12-08&to=2026-12-01&org=${ORG}&action=x.y&page=2`));
    expect([f.from, f.to]).toEqual(["2026-12-01", "2026-12-08"]);
    expect(auditQuery(f)).toEqual({ limit: 50, offset: 50, category: "privacy", action: "x.y", organization: ORG, from: "2026-12-01", to: "2026-12-08" });
  });
});

describe("configuration", () => {
  function backend() {
    const patches: Record<string, string>[] = [];
    let current: Record<string, unknown> = { ...CONFIG };
    server.use(
      http.get(apiUrl("/config/"), () => HttpResponse.json(current)),
      http.patch(apiUrl("/config/"), async ({ request }) => {
        const body = (await request.json()) as Record<string, string>;
        patches.push(body);
        current = { ...current, ...body, ...(body.wa_app_secret ? { wa_app_secret: SECRET_SET } : {}) };
        return HttpResponse.json(current);
      }),
    );
    return patches;
  }

  it("shows what setup still needs, secrets as set or not, and sends only changed flags", async () => {
    const patches = backend();
    const { container } = renderWithProviders(<ConfigPage />, { session: staff("ops_admin") });
    expect(await screen.findByText("Setup isn't complete")).toBeInTheDocument();
    expect(screen.getByText("Still needed: Gemini API key.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Other settings" })).toBeInTheDocument();
    const wa = screen.getByRole("heading", { name: "WhatsApp Cloud API" }).closest("form")!;
    expect(within(wa).getByText("Set")).toBeInTheDocument();
    expect(within(wa).getByText("Not set")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    const flags = screen.getByRole("heading", { name: "Feature flags" }).closest("form")!;
    expect(within(flags).getByRole("button", { name: "No changes" })).toBeDisabled();
    fireEvent.click(within(flags).getByRole("switch", { name: "Tax advice" }));
    fireEvent.click(within(flags).getByRole("button", { name: "Save 1 change" }));
    expect(await within(flags).findByText("1 change saved.")).toBeInTheDocument();
    expect(patches).toEqual([{ feature_tax_advice: "true" }]);

    fireEvent.change(within(wa).getByLabelText("App secret"), { target: { value: "s3cret" } });
    fireEvent.click(within(wa).getByRole("button", { name: "Save 1 change" }));
    await waitFor(() => expect(patches[1]).toEqual({ wa_app_secret: "s3cret" }));
    expect(await within(wa).findAllByText("Set")).toHaveLength(2);

    // Environment-only keys are shown read only and never sent; an environment value says so (FBG-124).
    const ai = screen.getByRole("heading", { name: "AI and address" }).closest("form")!;
    expect(within(ai).getAllByText("Server setting")).toHaveLength(2);
    expect(within(ai).getByDisplayValue("Local (Ollama)")).toHaveAttribute("readonly");
    expect(within(ai).getByDisplayValue("gemini-2.5-flash-lite")).toHaveAttribute("readonly");
    expect(within(ai).getByText(/From the server's environment\. Saving a value here replaces it\./)).toBeInTheDocument();
    expect(within(wa).getByText(/From the server's environment/)).toBeInTheDocument();
    expect(screen.getByText(/recorded in the audit trail by setting name/)).toBeInTheDocument();
  });

  it("a frozen module is turned on only after confirming; amounts are whole numbers", async () => {
    const patches = backend();
    renderWithProviders(<ConfigPage />, { session: staff("super_admin") });
    const flags = (await screen.findByRole("heading", { name: "Feature flags" })).closest("form")!;
    expect(within(flags).getByText("Frozen for launch")).toBeInTheDocument();
    fireEvent.click(within(flags).getByRole("switch", { name: "Reservations with token payment" }));
    fireEvent.click(within(flags).getByRole("button", { name: "Save 1 change" }));
    const dialog = await screen.findByRole("dialog", { name: "Turn on a frozen module?" });
    expect(patches).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole("button", { name: "Turn on anyway" }));
    await waitFor(() => expect(patches).toEqual([{ feature_deal_lock: "true" }]));

    const pay = screen.getByRole("heading", { name: "Reservation payments" }).closest("form")!;
    fireEvent.change(within(pay).getByLabelText("Smallest token amount"), { target: { value: "-5" } });
    fireEvent.click(within(pay).getByRole("button", { name: "Save 1 change" }));
    expect(await within(pay).findByText("Enter a whole number (0 or more).")).toBeInTheDocument();
    expect(patches).toHaveLength(1);
  });

  it("a frozen module the deployment doesn't allow is refused in words and nothing changes (FBG-119)", async () => {
    server.use(
      http.get(apiUrl("/config/"), () => HttpResponse.json(CONFIG)),
      http.patch(apiUrl("/config/"), () =>
        HttpResponse.json({ detail: "Frozen for the MVP", error_info: { status: 400, code: "config.frozen_flag", message: "Frozen for the MVP (MVP_SCOPE §4.2): feature_deal_lock." } }, { status: 400 }),
      ),
    );
    renderWithProviders(<ConfigPage />, { session: staff("ops_admin") });
    const flags = (await screen.findByRole("heading", { name: "Feature flags" })).closest("form")!;
    fireEvent.click(within(flags).getByRole("switch", { name: "Reservations with token payment" }));
    fireEvent.click(within(flags).getByRole("button", { name: "Save 1 change" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Turn on anyway" }));
    expect(await within(flags).findByText(/This deployment doesn't allow turning frozen modules on\. Nothing was saved\./)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(within(flags).getByRole("button", { name: "Save 1 change" })).toBeEnabled();
  });
});

describe("circuits", () => {
  it("open circuits come first and reset after confirming; isolated organizations are listed", async () => {
    let reset = "";
    server.use(
      http.get(apiUrl("/sla/status/"), () =>
        HttpResponse.json({
          circuits: { meta_cloud_api: "CLOSED", llm_provider: reset ? "CLOSED" : "OPEN", whisper_stt: "CLOSED" },
          outages: { llm_provider: { is_open: !reset, error_rate: 0.62, updated_at: "2026-12-08T09:00:00Z" } },
          queue_isolation: { isolated_orgs: [ORG], total_monitored: 3 },
          as_of: "2026-12-08T09:05:00Z",
        }),
      ),
      http.post(apiUrl("/sla/circuits/llm_provider/reset/"), () => ((reset = "yes"), HttpResponse.json({ service: "llm_provider", state: "CLOSED" }))),
    );
    const { container } = renderWithProviders(<SlaPage />, { session: staff("ops_admin") });
    expect(await screen.findByText("1 circuit is open")).toBeInTheDocument();
    const cards = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(cards[0]).toBe("AI model provider");
    expect(screen.getByText("Error rate 62%")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^11111111/ })).toHaveAttribute("href", `/admin/organizations/${ORG}`);
    expect(screen.getAllByRole("button", { name: "Reset circuit" })).toHaveLength(1);
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: "Reset circuit" }));
    const dialog = await screen.findByRole("dialog", { name: "Reset the AI model provider circuit?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Reset circuit" }));
    expect(await screen.findByText("AI model provider: Working.")).toBeInTheDocument();
    expect(await screen.findByText("All services are working")).toBeInTheDocument();
  });
});

describe("security events", () => {
  beforeEach(() => (mockPath = "/admin/system/security"));

  it("lists events with the filters sent; the type filter goes into the address; the chain check reports", async () => {
    mockSearch = new URLSearchParams("type=auth_failure&page=2");
    const asked: URLSearchParams[] = [];
    let valid = true;
    server.use(
      http.get(apiUrl("/security/events/"), ({ request }) => {
        asked.push(new URL(request.url).searchParams);
        return HttpResponse.json({
          count: 41,
          next: null,
          previous: null,
          results: [
            { id: "e1", event_type: "auth_failure", event_type_display: "Auth Failure", severity: 3, severity_display: "High", ip_address: "10.0.0.9", user_id: "", organization_id: "", endpoint: "/api/v1/auth/login/", http_method: "POST", threat_detail: "bad password x5", request_id: "r", record_hash: "h", created_at: "2026-12-08T09:00:00Z" },
          ],
        });
      }),
      http.get(apiUrl("/security/chain-verify/"), ({ request }) =>
        HttpResponse.json(valid ? { valid: true, message: "OK — 1 records verified", records_checked: Number(new URL(request.url).searchParams.get("limit")) } : { valid: false, message: "Chain broken at record e1: hash mismatch", records_checked: 1000 }),
      ),
      http.get(apiUrl("/organizations/"), () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] })),
    );
    const { container } = renderWithProviders(<SecurityEventsPage />, { session: staff("compliance_admin") });
    expect(await screen.findByText(/41\W*events/)).toBeInTheDocument();
    expect(screen.getAllByText("bad password x5").length).toBeGreaterThan(0);
    expect(asked[0].get("event_type")).toBe("auth_failure");
    expect(asked[0].get("page")).toBe("2");
    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("combobox", { name: "Event" }));
    fireEvent.click(await screen.findByRole("option", { name: "SQL injection attempt" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/admin/system/security?type=sql_injection");

    fireEvent.click(screen.getByRole("button", { name: "Check chain" }));
    expect(await screen.findByText("The chain is intact")).toBeInTheDocument();
    expect(screen.getByText("1,000 events checked.")).toBeInTheDocument(); // records_checked, the real count (FBG-123)
    valid = false;
    fireEvent.click(screen.getByRole("button", { name: "Check chain" }));
    expect(await screen.findByText("The chain is broken")).toBeInTheDocument();
    expect(screen.getByText("Chain broken at record e1: hash mismatch")).toBeInTheDocument();
  });
});

describe("audit trail", () => {
  beforeEach(() => (mockPath = "/admin/audit-events"));

  it("pages by offset, applies filters through the address, opens personal details on request, reports a broken chain", async () => {
    mockSearch = new URLSearchParams("category=admin");
    const asked: URLSearchParams[] = [];
    server.use(
      http.get(apiUrl("/audit-events/"), ({ request }) => {
        asked.push(new URL(request.url).searchParams);
        return HttpResponse.json({
          count: 1,
          limit: 50,
          offset: 0,
          results: [
            { seq: 42, at: "2026-12-08T09:00:00Z", category: "admin", action: "organization.suspended", actor_id: "u-12345678-abc", organization_id: ORG, target_type: "organization", target_id: ORG, meta: { reason_length: 12 }, details: { ip: "10.0.0.7", reason: "Repeated spam" }, redacted: false, hash: "abc123" },
          ],
        });
      }),
      http.get(apiUrl("/audit-events/verify/"), () => HttpResponse.json({ ok: false, checked: 41, head_seq: 42, head_hash: "abc", broken_at: 17, reason: "previous hash does not match" })),
      http.get(apiUrl("/organizations/"), () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] })),
    );
    const { container } = renderWithProviders(<AuditEventsPage />, { session: staff("ops_admin") });
    expect((await screen.findAllByText("organization.suspended")).length).toBeGreaterThan(0);
    expect(Object.fromEntries(asked[0])).toEqual({ category: "admin", limit: "50", offset: "0" });
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.change(screen.getByLabelText(/^Action/), { target: { value: " organization.suspended " } });
    fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/admin/audit-events?category=admin&action=organization.suspended");

    fireEvent.click(screen.getAllByRole("button", { name: "Details of event 42" })[0]);
    const dialog = await screen.findByRole("dialog", { name: "Event 42" });
    expect(within(dialog).getByText("reason_length")).toBeInTheDocument();
    expect(within(dialog).queryByText("Repeated spam")).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Show 2 personal details" }));
    expect(within(dialog).getByText("Repeated spam")).toBeInTheDocument();
    fireEvent.keyDown(dialog, { key: "Escape" });

    fireEvent.click(screen.getByRole("button", { name: "Check chain" }));
    expect(await screen.findByText("Broken at event 17")).toBeInTheDocument();
    expect(screen.getByText("previous hash does not match")).toBeInTheDocument();
  });
});

describe("console sections", () => {
  it("ops admins get system and audit pages; compliance admins only the audit ones; support admins neither", () => {
    mockPath = "/admin";
    const names = (role: PlatformRole) => {
      const { unmount } = renderWithProviders(<AdminShell>content</AdminShell>, { session: staff(role) });
      const found = ["Configuration and flags", "SLA and circuits", "Audit trail", "Security events"].filter((n) => screen.queryAllByRole("link", { name: n }).length > 0);
      unmount();
      return found;
    };
    expect(names("ops_admin")).toEqual(["Configuration and flags", "SLA and circuits", "Audit trail", "Security events"]);
    expect(names("compliance_admin")).toEqual(["Audit trail", "Security events"]);
    expect(names("support_admin")).toEqual([]);
  });
});
