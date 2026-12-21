/**
 * FE-ORG-006 setup guide (SCR-ORG-002) and go-live checklist (SCR-ORG-003): readiness read from each
 * screen's own endpoint (pakpropai@b25ddb2), skips kept in this browser, going live through the WhatsApp
 * going-live card (provisioning/start).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { GoLivePage, SetupGuidePage, SetupProgressCard, canStartGoLive } from "@/features/onboarding";
import { SettingsPage } from "@/features/settings";
import { SECRET_MASK } from "@/features/settings/whatsapp-api";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import type { OrgRole } from "@/lib/session/types";

setupMswServer();
afterEach(() => localStorage.clear());

const PROFILE = {
  id: TEST_ORG_ID, name: "Acme Realty", slug: "acme", org_type: "agency", plan: "trial", phone: "", email: "", website: "",
  logo: null, brand_color: "#1B4F72", country: "AE", language: "en", measurement_system: "imperial", city: "", address: "",
  license_number: "", is_active: true, is_verified: false, agent_count: 1, lead_count: 0, property_count: 0,
  created_at: "2026-11-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z",
};
const WA_EMPTY = {
  phone_number_id: "", display_phone: "", access_token: "", app_id: "", app_secret: "", verify_token: "", is_active: false,
  webhook_verified_at: null, ai_enabled: true, auto_reply_enabled: true, otp_template_name: "", waba_id: "", directory_keywords: [],
  category_tags: [], localized_greeting: "", support_hours: {}, meta_profile_synced_at: null, configured: false,
};
const WA_LIVE = {
  ...WA_EMPTY, phone_number_id: "123456789", display_phone: "+97141234567", access_token: SECRET_MASK, waba_id: "998877",
  is_active: true, webhook_verified_at: "2026-12-02T09:00:00Z", configured: true,
};
const member = (id: string, role: OrgRole) => ({
  id, user_id: `u-${id}`, user_phone: null, user_name: `M${id}`, agent_id: null, role, employment_type: "internal", is_active: true, joined_at: "2026-11-02T00:00:00Z",
});
const RULES = { organization: TEST_ORG_ID, strategy: "best_match", match_city: "prefer", match_area: "off", match_language: "off", match_specialization: "off", only_available: true, max_open_leads: null };
const agent = (receives: boolean) => ({
  agent_id: "1", name: "Bilal", employment_type: "internal", is_active: true, availability_status: "available", cities: [], areas: [], languages: [],
  specializations: [], accepts_leads: receives, max_open_leads: null, cap: null, open_leads: 0, receives_leads: receives,
});

type Setup = { profile?: object | "forbidden"; theme?: object; wa?: object; mode?: string | null; members?: object[]; invites?: object[]; saved?: boolean; agents?: object[]; published?: number; plan?: string };
function mockSetup(o: Setup = {}) {
  const log: string[] = [];
  server.use(
    http.get(apiUrl("/organizations/me/"), () => (o.profile === "forbidden" ? apiError(403, "permission_denied", "x") : HttpResponse.json(o.profile ?? PROFILE))),
    http.get(apiUrl("/organizations/me/theme/"), () => HttpResponse.json(o.theme ?? { primary_color: "#0F766E", secondary_color: "#4F46E5", accent_color: "#0891B2", logo_url: "" })),
    http.get(apiUrl("/whatsapp/config/"), () => HttpResponse.json(o.wa ?? WA_EMPTY)),
    http.get(apiUrl("/provisioning/status/"), () =>
      o.mode
        ? HttpResponse.json({ operational_mode: o.mode, last_step: "", error_detail: "", waba_verified_at: null, webhook_verified_at: null, templates_approved_at: null, data_migrated_at: null, sandbox_leads_migrated: 0, sandbox_sessions_migrated: 0, sandbox_properties_migrated: 0, updated_at: "2026-12-02T00:00:00Z" })
        : apiError(404, "not_found", "Provisioning record not found."),
    ),
    http.post(apiUrl("/provisioning/start/"), () => (log.push("start"), HttpResponse.json({ detail: "Provisioning started." }, { status: 202 }))),
    http.get(apiUrl("/organizations/me/members/"), () => HttpResponse.json(o.members ?? [member("1", "owner")])),
    http.get(apiUrl("/organizations/me/invites/"), () => HttpResponse.json(o.invites ?? [])),
    http.get(apiUrl("/leads/assignment/rules/"), () => HttpResponse.json({ ...RULES, saved: o.saved ?? false })),
    http.get(apiUrl("/leads/assignment/team/"), () => HttpResponse.json({ organization: TEST_ORG_ID, results: o.agents ?? [] })),
    http.get(apiUrl("/properties/"), ({ request }) => {
      log.push(`properties ${new URL(request.url).search}`);
      return HttpResponse.json({ count: o.published ?? 0, next: null, previous: null, results: [] });
    }),
    http.get(apiUrl("/billing/usage/"), () => HttpResponse.json({ plan: o.plan ?? "trial", limits: {}, usage: {} })),
  );
  return log;
}

const DONE: Setup = {
  profile: { ...PROFILE, phone: "+97141234567", email: "hi@acme.ae", city: "Dubai", license_number: "12345" },
  theme: { primary_color: "#0F766E", secondary_color: "#4F46E5", accent_color: "#0891B2", logo_url: "", updated_at: "2026-12-02T00:00:00Z" },
  wa: WA_LIVE, members: [member("1", "owner"), member("2", "agent")], saved: true, agents: [agent(true)], published: 3, plan: "professional",
};

const render = (ui: React.ReactElement, role: OrgRole = "owner") =>
  renderWithProviders(<ToastProvider>{ui}</ToastProvider>, { session: { ...makeSession({ account: "developer", role }), timeZone: "Asia/Dubai" }, orgId: TEST_ORG_ID });

const stepCard = (title: string) => screen.getByRole("heading", { name: new RegExp(`^${title}`) }).closest("li")!;

describe("setup guide", () => {
  it("new organization: each step's status comes from its own screen; links open that screen; accessible", async () => {
    const log = mockSetup();
    const { container } = render(<SetupGuidePage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("0 of 7 steps done")).toBeInTheDocument();
    for (const s of ["Organization profile", "Market and licence", "Branding", "WhatsApp", "Team", "Lead routing", "First listing"]) {
      expect(within(stepCard(s)).getByText("To do")).toBeInTheDocument();
    }
    expect(within(stepCard("WhatsApp")).getByRole("link", { name: "Open WhatsApp" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/settings/whatsapp`);
    expect(within(stepCard("First listing")).getByRole("link", { name: "Open First listing" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/listings/new`);
    expect(screen.getByRole("link", { name: /Go-live checklist/ })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/onboarding/go-live`);
    expect(screen.getByRole("progressbar", { name: "Setup progress" })).toHaveAttribute("aria-valuenow", "0");
    expect(log).toContain("properties ?status=published&page_size=1");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("set-up organization: all done, links say Review", async () => {
    mockSetup(DONE);
    render(<SetupGuidePage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("7 of 7 steps done")).toBeInTheDocument();
    expect(within(stepCard("Team")).getByRole("link", { name: "Open Team" })).toHaveTextContent("Review");
  });

  it("an open invite counts for Team; a market without an agency licence marks it Not needed", async () => {
    mockSetup({ profile: { ...PROFILE, country: "PK" }, invites: [{ id: 1 }] });
    render(<SetupGuidePage orgId={TEST_ORG_ID} />);
    await waitFor(() => expect(within(stepCard("Market and licence")).getByText("Not needed")).toBeInTheDocument());
    expect(within(stepCard("Market and licence")).queryByRole("link")).toBeNull();
    expect(within(stepCard("Team")).getByText("Done")).toBeInTheDocument();
  });

  it("profile unreadable (FBG-072): Can't check with the reason, never counted as done", async () => {
    mockSetup({ profile: "forbidden" });
    render(<SetupGuidePage orgId={TEST_ORG_ID} />);
    await waitFor(() => expect(within(stepCard("Organization profile")).getByText("Can't check")).toBeInTheDocument());
    expect(within(stepCard("Market and licence")).getByText("Can't check")).toBeInTheDocument();
    expect(screen.getAllByText(/We couldn't read the profile/)).toHaveLength(2);
    expect(screen.getByText("0 of 7 steps done")).toBeInTheDocument();
  });

  it("skip counts the step as handled, is remembered, and can be undone", async () => {
    mockSetup();
    const first = render(<SetupGuidePage orgId={TEST_ORG_ID} />);
    await screen.findByText("0 of 7 steps done");
    fireEvent.click(screen.getByRole("button", { name: "Skip Branding" }));
    expect(within(stepCard("Branding")).getByText("Skipped")).toBeInTheDocument();
    expect(screen.getByText("1 of 7 steps done")).toBeInTheDocument();
    first.unmount();
    render(<SetupGuidePage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("1 of 7 steps done")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Undo skip for Branding" }));
    expect(screen.getByText("0 of 7 steps done")).toBeInTheDocument();
  });

  it("not for staff without org.settings; the settings hub links it", async () => {
    render(<SetupGuidePage orgId={TEST_ORG_ID} />, "team_manager");
    expect(screen.getByText("Setup isn't available to you")).toBeInTheDocument();
    render(<SettingsPage orgId={TEST_ORG_ID} />);
    expect(screen.getByRole("link", { name: /Setup guide/ })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/onboarding`);
  });
});

describe("go-live checklist", () => {
  it("credentials are what provisioning/start requires", () => {
    expect(canStartGoLive({ waba_id: "998877", access_token: SECRET_MASK })).toBe(true);
    expect(canStartGoLive({ waba_id: "", access_token: SECRET_MASK })).toBe(false);
    expect(canStartGoLive({ waba_id: "998877", access_token: "" })).toBe(false);
    expect(canStartGoLive(undefined)).toBe(false);
  });

  it("nothing ready: required item not ready, recommendations warned, test message is a manual check; accessible", async () => {
    mockSetup();
    const { container } = render(<GoLivePage orgId={TEST_ORG_ID} />);
    const row = (title: string) => screen.getByText(title).closest("li")!;
    await waitFor(() => expect(within(row("WhatsApp Business Account ID and access token")).getByText("Not yet")).toBeInTheDocument());
    expect(within(row("WhatsApp Business Account ID and access token")).getByText("Required")).toBeInTheDocument();
    expect(within(row("Test message")).getByText("Check yourself")).toBeInTheDocument();
    expect(within(row("Published listing")).getByText(/None published/)).toBeInTheDocument();
    expect(within(row("Plan")).getByText(/Trial plan/)).toBeInTheDocument();
    expect(await screen.findByText("3 recommended items aren't ready")).toBeInTheDocument();
    expect(within(row("Someone receives leads")).getByRole("link", { name: "Fix: Someone receives leads" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/routing`);
    expect(await screen.findByText("Save the WhatsApp Business Account ID and access token first.")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("ready: no warning, Go live starts provisioning after confirmation", async () => {
    const log = mockSetup(DONE);
    render(<GoLivePage orgId={TEST_ORG_ID} />);
    await waitFor(() => expect(screen.getAllByText("Ready")).toHaveLength(5));
    expect(screen.queryByText(/recommended item/)).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Go live" }));
    const dialog = await screen.findByRole("dialog", { name: "Go live with your WhatsApp number?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Go live" }));
    await waitFor(() => expect(log).toContain("start"));
  });

  it("already live: the card says so and no warning shows", async () => {
    mockSetup({ ...DONE, published: 0, mode: "production" });
    render(<GoLivePage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("You're live")).toBeInTheDocument();
    expect(screen.queryByText(/recommended item/)).toBeNull();
  });
});

describe("setup progress on Home (UX-J-001)", () => {
  it("unfinished setup: progress, the next step and a way into the guide; accessible", async () => {
    mockSetup({ profile: { ...PROFILE, phone: "+97141234567", email: "hi@acme.ae", city: "Dubai", license_number: "12345" } });
    const { container } = render(<SetupProgressCard orgId={TEST_ORG_ID} />);
    expect(await screen.findByRole("heading", { name: "Finish setting up" })).toBeInTheDocument();
    expect(screen.getByText("2 of 7 steps done")).toBeInTheDocument();
    expect(screen.getByText("Next: Branding")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Setup progress" })).toHaveAttribute("aria-valuenow", "2");
    expect(screen.getByRole("link", { name: "Continue setup" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/onboarding`);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("skipped steps count, as in the guide, and the next step moves on", async () => {
    mockSetup();
    localStorage.setItem(`realtron_setup_skipped:${TEST_ORG_ID}`, JSON.stringify(["profile", "licence", "branding"]));
    render(<SetupProgressCard orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("Next: WhatsApp")).toBeInTheDocument();
  });

  it("someone working alone: no team or routing steps, until they invite someone (UX-AUD-011)", async () => {
    const solo = () => {
      const session = { ...makeSession({ account: "developer", role: "owner" }), timeZone: "Asia/Dubai" };
      session.memberships[0]!.organization.type = "individual";
      return renderWithProviders(<ToastProvider><SetupGuidePage orgId={TEST_ORG_ID} /></ToastProvider>, { session, orgId: TEST_ORG_ID });
    };
    mockSetup({ ...DONE, members: [member("1", "owner")], saved: false });
    const first = solo();
    expect(await screen.findByText("5 of 5 steps done")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /^(Team|Lead routing)/ })).toBeNull();
    expect(screen.getByText(/You work on your own/)).toBeInTheDocument();
    first.unmount();
    mockSetup({ ...DONE, saved: false });
    solo();
    expect(await screen.findByText("6 of 7 steps done")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /^Lead routing/ })).toBeInTheDocument();
  });

  it("finished setup: nothing on Home", async () => {
    const log = mockSetup(DONE);
    render(<SetupProgressCard orgId={TEST_ORG_ID} />);
    await waitFor(() => expect(log).toContain("properties ?status=published&page_size=1"));
    await new Promise((r) => setTimeout(r, 50)); // let every source settle
    expect(screen.queryByRole("heading", { name: "Finish setting up" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Continue setup" })).toBeNull();
  });
});
