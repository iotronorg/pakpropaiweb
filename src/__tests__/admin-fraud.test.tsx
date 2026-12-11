/**
 * FE-ADMIN-004 fraud desk (SCR-ADM-015…017): figures and alerts with links only where the role may open
 * them, the fraud check (answer read as text, throttling said in words), the blacklist (one word, a
 * reason, expiry, update of an existing entry, remove after confirming) and flagged accounts.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { BlacklistPage, FlaggedUsersPage, FraudPage } from "@/features/admin";
import { blacklistRefusalField, normaliseToken, readCheck } from "@/features/admin/fraud-api";
import type { PlatformRole } from "@/lib/session/types";
import { makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
});

let mockPath = "/admin/fraud";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  usePathname: () => mockPath,
  useSearchParams: () => new URLSearchParams(),
}));

const staff = (role: PlatformRole) => makeSession({ account: "admin", platformRole: role });
const list = <T,>(results: T[]) => ({ count: results.length, results });
const VID = "9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d";
const PID = "f16837f3-bc6c-475d-84a7-755b4c584067";

const stats = {
  suspicious_scans: 3, red_flag_scans: 5, fraud_verifications: 2, disputed_properties: 1,
  high_risk_properties: 4, blacklisted_tokens: 6, alerts_last_7_days: 7,
};
const alerts = [
  { id: "12", type: "document_scan", severity: "high", phone: "+923001234567", detail: "Sale deed — 2 red flag(s): stamp", code: "document_flags", flags: ["stamp_mismatch", "b", "c", "d"], document_type: "sale_deed", ai_score: null, owner: "Ali Khan", created_at: "2026-12-08T09:00:00Z" },
  { id: VID, type: "verification", severity: "high", phone: "+923007654321", detail: "Verification fraud flags: name mismatch", owner: "10 marla house", created_at: "2026-12-08T08:00:00Z" },
  { id: PID, type: "property", severity: "medium", phone: "", detail: "High-risk property — no AI score yet", code: "high_risk_listing", flags: [], document_type: null, ai_score: null, owner: "Plot in DHA", created_at: "2026-12-07T08:00:00Z" },
];

function signals() {
  server.use(
    http.get(apiUrl("/verification/fraud/stats/"), () => HttpResponse.json(stats)),
    http.get(apiUrl("/verification/fraud/alerts/"), ({ request }) => {
      expect(new URL(request.url).searchParams.get("limit")).toBe("100");
      return HttpResponse.json(list(alerts));
    }),
  );
}

describe("helpers", () => {
  it("blacklist entries are one to six lower-case words, spaces collapsed; the check answer is read as text", () => {
    expect(normaliseToken("  +923001234567 ")).toBe("+923001234567");
    expect(normaliseToken("FakeSociety")).toBe("fakesociety");
    expect(normaliseToken("  Fake \t  Society  ")).toBe("fake society");
    expect(normaliseToken("one two three four five six")).toBe("one two three four five six");
    expect(normaliseToken("one two three four five six seven")).toBeNull();
    expect(normaliseToken("   ")).toBeNull();
    expect(blacklistRefusalField("blacklist.too_many_words")).toBe("token");
    expect(blacklistRefusalField("blacklist.reason_required")).toBe("reason");
    expect(blacklistRefusalField("http_400")).toBeNull();
    expect(readCheck({ risk: "HIGH", flags: ["a", null, 3], verify_steps: "no", source: "ai" })).toEqual({
      risk: "high", flags: ["a", "3"], recommendation: "", verifySteps: [], source: "ai", flagCodes: [], stepCodes: [], recommendationCode: "", token: "", language: "en",
    });
  });
});

describe("signals", () => {
  beforeEach(() => (mockPath = "/admin/fraud"));

  it("ops admins see the figures and alerts; requests and listings open in the console", async () => {
    signals();
    const { container } = renderWithProviders(<FraudPage />, { session: staff("ops_admin") });
    expect(await screen.findByText("Sale deed. Warnings: stamp mismatch, b, c and 1 more")).toBeInTheDocument();
    expect(screen.getByText("High-risk listing. No AI score yet")).toBeInTheDocument();
    // Without a code: the backend's sentence.
    expect(screen.getByText("Verification fraud flags: name mismatch")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "10 marla house" })).toHaveAttribute("href", `/admin/verification/${VID}`);
    expect(screen.getByRole("link", { name: "Plot in DHA" })).toHaveAttribute("href", `/admin/properties/${PID}`);
    // Scanned documents open their review (SCR-ADM-014, FE-ADMIN-013).
    expect(screen.getByRole("link", { name: "Ali Khan" })).toHaveAttribute("href", "/admin/verification/documents/12");
    expect(screen.getByRole("link", { name: "Signals" })).toHaveAttribute("aria-current", "page");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("compliance admins can't open listings from an alert", async () => {
    signals();
    renderWithProviders(<FraudPage />, { session: staff("compliance_admin") });
    expect(await screen.findByRole("link", { name: "10 marla house" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Plot in DHA" })).not.toBeInTheDocument();
  });

  it("the fraud check shows the answer, and a throttled check says so", async () => {
    signals();
    let body: unknown;
    let throttled = false;
    server.use(
      http.post(apiUrl("/verification/fraud-check/"), async ({ request }) => {
        body = await request.json();
        if (throttled) return apiError(429, "throttled", "Request was throttled.");
        return HttpResponse.json({ risk: "high", flags: ['"0300111" is on the known fraud blacklist.'], recommendation: "Avoid this transaction immediately.", verify_steps: ["Report to FBR", "A step of the future"], source: "blacklist", code: "blacklisted", flag_codes: ["blacklisted"], params: { token: "0300111" }, recommendation_code: "avoid", verify_step_codes: ["report_fbr", "new_code"], market: "PK", language: "en" });
      }),
    );
    server.use(http.get(apiUrl("/markets/"), () => HttpResponse.json({ count: 1, results: [{ code: "PK", name: "Pakistan" }] })));
    renderWithProviders(<FraudPage />, { session: staff("ops_admin") });
    const box = await screen.findByLabelText("Text to check");
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByText("Enter something to check.")).toBeInTheDocument();
    expect(body).toBeUndefined();
    fireEvent.change(box, { target: { value: " call 0300111 " } });
    fireEvent.keyDown(await screen.findByRole("combobox", { name: "Market" }), { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("option", { name: "Pakistan" }));
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByText("On the blacklist")).toBeInTheDocument();
    expect(screen.getAllByText("High risk").length).toBeGreaterThan(0);
    expect(screen.getByText("“0300111” is on the fraud blacklist.")).toBeInTheDocument();
    expect(screen.getByText("Don't go ahead with this deal.")).toBeInTheDocument();
    expect(screen.getByText("Report it to the FBR property verification portal.")).toBeInTheDocument();
    expect(screen.getByText("A step of the future")).toBeInTheDocument(); // an unknown code: the backend's words
    expect(body).toEqual({ query: "call 0300111", language: "en", market: "PK" });
    throttled = true;
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByText(/Too many checks for now/)).toBeInTheDocument();
    expect(screen.queryByText("On the blacklist")).not.toBeInTheDocument();
  });

  it("figures that fail offer a retry; no alerts says so", async () => {
    server.use(
      http.get(apiUrl("/verification/fraud/stats/"), () => apiError(500, "server_error", "Boom")),
      http.get(apiUrl("/verification/fraud/alerts/"), () => HttpResponse.json(list([]))),
    );
    renderWithProviders(<FraudPage />, { session: staff("ops_admin") });
    expect(await screen.findByText("No alerts")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});

describe("blacklist", () => {
  beforeEach(() => (mockPath = "/admin/fraud/blacklist"));

  const entry = (over: Record<string, unknown> = {}) => ({
    id: 1, token: "+923001112222", reason: "Sold the same plot twice", added_by: "+923009999999", expires_at: null, created_at: "2026-12-01T10:00:00Z", ...over,
  });

  it("adds a phrase with a reason and expiry, updates an existing one, and removes after confirming", async () => {
    let entries = [entry(), entry({ id: 2, token: "fakesociety", reason: "", added_by: "system", expires_at: "2027-01-01T00:00:00Z" })];
    const posted: unknown[] = [];
    let removed: string | null = null;
    server.use(
      http.get(apiUrl("/verification/fraud/blacklist/"), () => HttpResponse.json(list(entries))),
      http.get(apiUrl("/verification/fraud/stats/"), () => HttpResponse.json(stats)),
      http.post(apiUrl("/verification/fraud/blacklist/"), async ({ request }) => {
        const b = (await request.json()) as { token: string; reason: string };
        posted.push(b);
        if (b.token === "refused") return HttpResponse.json({ detail: "reason is required.", code: "blacklist.reason_required" }, { status: 400 });
        const existing = entries.find((e) => e.token === b.token);
        if (existing) return HttpResponse.json({ ...existing, reason: b.reason, created: false });
        entries = [entry({ id: 3, token: b.token, reason: b.reason }), ...entries];
        return HttpResponse.json({ id: 3, token: b.token, reason: b.reason, expires_at: null, created: true }, { status: 201 });
      }),
      http.delete(apiUrl("/verification/fraud/blacklist/:id/"), ({ params }) => {
        removed = String(params.id);
        entries = entries.filter((e) => String(e.id) !== removed);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { container } = renderWithProviders(<BlacklistPage />, { session: staff("compliance_admin") });
    expect((await screen.findAllByText("Sold the same plot twice")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("System").length).toBeGreaterThan(0);
    expect(screen.getByText("2 entries")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Blacklist" })).toHaveAttribute("aria-current", "page");
    expect(await axe(container)).toHaveNoViolations();

    const token = screen.getByLabelText(/Word, phone or ID number/);
    fireEvent.change(token, { target: { value: "one two three four five six seven" } });
    fireEvent.click(screen.getByRole("button", { name: "Add to blacklist" }));
    expect(await screen.findByText("Use at most 6 words: checks look for runs of up to 6 words.")).toBeInTheDocument();
    expect(screen.getByText("Give a reason.")).toBeInTheDocument();
    expect(posted).toHaveLength(0);

    // The backend's own refusal lands under its field, in words.
    fireEvent.change(token, { target: { value: "refused" } });
    fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Add to blacklist" }));
    await waitFor(() => expect(posted).toHaveLength(1));
    expect(await screen.findByText("Give a reason.")).toBeInTheDocument();
    posted.length = 0;

    fireEvent.change(token, { target: { value: "  Scam   Co  Estates " } });
    fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: "Reported by three buyers" } });
    fireEvent.click(screen.getByRole("combobox", { name: "Remove automatically" }));
    fireEvent.click(await screen.findByRole("option", { name: "After 30 days" }));
    fireEvent.click(screen.getByRole("button", { name: "Add to blacklist" }));
    expect(await screen.findByText("scam co estates is on the blacklist.")).toBeInTheDocument();
    expect(posted[0]).toEqual({ token: "scam co estates", reason: "Reported by three buyers", ttl_days: 30 });
    expect((await screen.findAllByText("scam co estates")).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/Word, phone or ID number/), { target: { value: "fakesociety" } });
    fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: "Not registered" } });
    fireEvent.click(screen.getByRole("button", { name: "Add to blacklist" }));
    expect(await screen.findByText(/fakesociety was already on the blacklist/)).toBeInTheDocument();
    expect(posted[1]).toEqual({ token: "fakesociety", reason: "Not registered" });

    fireEvent.click(screen.getAllByRole("button", { name: "Remove +923001112222" })[0]);
    const dialog = await screen.findByRole("dialog", { name: "Remove +923001112222 from the blacklist?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));
    expect(await screen.findByText("+923001112222 was removed from the blacklist.")).toBeInTheDocument();
    expect(removed).toBe("1");
  });

  it("an empty blacklist says so", async () => {
    server.use(http.get(apiUrl("/verification/fraud/blacklist/"), () => HttpResponse.json(list([]))));
    renderWithProviders(<BlacklistPage />, { session: staff("ops_admin") });
    expect(await screen.findByText("The blacklist is empty")).toBeInTheDocument();
  });
});

describe("flagged accounts", () => {
  beforeEach(() => (mockPath = "/admin/fraud/users"));

  const users = [
    { phone: "+923001234567", reason: "Suspicious document scan", flags: ["stamp_mismatch"], risk: "high", last_seen: "2026-12-08T09:00:00Z" },
    { phone: "+923335550000", reason: "High message volume (120 messages)", flags: [], risk: "low", last_seen: "2026-12-07T09:00:00Z" },
  ];

  it("lists phones with the reason in words; staff who read users can look the account up", async () => {
    server.use(http.get(apiUrl("/verification/fraud/users/"), () => HttpResponse.json(list(users))));
    const { container } = renderWithProviders(<FlaggedUsersPage />, { session: staff("compliance_admin") });
    expect((await screen.findAllByText("Sent a suspicious document")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Very many WhatsApp messages (120)").length).toBeGreaterThan(0);
    const [find] = screen.getAllByRole("link", { name: /Find the account for/ });
    expect(find).toHaveAttribute("href", "/admin/users?q=%2B923001234567");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("an empty list says so; the tab is marked", async () => {
    server.use(http.get(apiUrl("/verification/fraud/users/"), () => HttpResponse.json(list([]))));
    renderWithProviders(<FlaggedUsersPage />, { session: staff("ops_admin") });
    expect(await screen.findByText("No flagged accounts")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("link", { name: "Flagged accounts" })).toHaveAttribute("aria-current", "page"));
  });
});
