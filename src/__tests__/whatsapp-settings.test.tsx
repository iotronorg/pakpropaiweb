/**
 * FE-ORG-003 WhatsApp settings (SCR-ORG-102) and the Settings hub against backend shapes
 * (pakpropai@b25ddb2 apps/whatsapp/views.py OrgWhatsApp*View, provisioning_views.py).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import {
  SECRET_MASK,
  SettingsPage,
  WhatsAppSettingsPage,
  connectionDiff,
  connectionState,
  profilePayload,
  toConnectionDraft,
  validDisplayPhone,
  type ProvisioningRecord,
  type WaConfig,
} from "@/features/settings";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import type { AccountType, OrgRole } from "@/lib/session/types";

setupMswServer();

const EMPTY: WaConfig = {
  phone_number_id: "", display_phone: "", access_token: "", app_id: "", app_secret: "", verify_token: "",
  is_active: false, webhook_verified_at: null, ai_enabled: true, auto_reply_enabled: true, otp_template_name: "",
  waba_id: "", directory_keywords: [], category_tags: [], localized_greeting: "", support_hours: {},
  meta_profile_synced_at: null, configured: false,
};
const CONNECTED: WaConfig = {
  ...EMPTY, phone_number_id: "1234567890", display_phone: "+923001112222", access_token: SECRET_MASK, app_secret: SECRET_MASK,
  verify_token: SECRET_MASK, app_id: "55555", waba_id: "777777", is_active: true, webhook_verified_at: "2026-11-30T10:00:00Z",
  category_tags: ["REAL_ESTATE", "FINANCE"], localized_greeting: "Salaam!", configured: true,
};
const record = (extra: Partial<ProvisioningRecord> = {}): ProvisioningRecord => ({
  operational_mode: "sandbox", last_step: "", error_detail: "", waba_verified_at: null, webhook_verified_at: null,
  templates_approved_at: null, data_migrated_at: null, sandbox_leads_migrated: 0, sandbox_sessions_migrated: 0,
  sandbox_properties_migrated: 0, updated_at: "2026-12-01T00:00:00Z", ...extra,
});

type Opts = { config?: WaConfig; provisioning?: ProvisioningRecord | null; verify?: () => Response; test?: () => Response };
function mockApi({ config = EMPTY, provisioning = null, verify, test }: Opts = {}) {
  const sent: Array<[string, unknown]> = [];
  let current = { ...config };
  let prov = provisioning;
  server.use(
    http.get(apiUrl("/whatsapp/config/"), () => HttpResponse.json(current)),
    http.patch(apiUrl("/whatsapp/config/"), async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      sent.push(["patch", body]);
      const next = { ...current, ...body } as WaConfig;
      for (const k of ["access_token", "app_secret", "verify_token"] as const) if (body[k]) next[k] = SECRET_MASK;
      const { configured: _c, ...rest } = next; // PATCH answers without `configured`
      void _c;
      current = { ...next, configured: true };
      return HttpResponse.json(rest);
    }),
    http.post(apiUrl("/whatsapp/config/verify/"), () => (verify ? verify() : HttpResponse.json({ ok: true, detail: "Connection verified successfully." }))),
    http.post(apiUrl("/whatsapp/config/test-message/"), () => (test ? test() : HttpResponse.json({ ok: true }))),
    http.post(apiUrl("/whatsapp/config/sync/"), () => {
      sent.push(["sync", null]);
      return HttpResponse.json({ status: "queued", synced_at: null });
    }),
    http.get(apiUrl("/provisioning/status/"), () => (prov ? HttpResponse.json(prov) : apiError(404, "not_found", "Provisioning record not found."))),
    http.post(apiUrl("/provisioning/:action/"), ({ params }) => {
      sent.push([`provisioning ${params.action}`, null]);
      prov = record({ ...(prov ?? {}), operational_mode: "provisioning", last_step: "waba" });
      return HttpResponse.json({ detail: "Provisioning started." }, { status: 202 });
    }),
  );
  return sent;
}

const as = (role: OrgRole, account: AccountType = "developer") => ({ ...makeSession({ account, role }), timeZone: "Asia/Karachi" });
const renderPage = (session = as("owner")) =>
  renderWithProviders(
    <ToastProvider>
      <WhatsAppSettingsPage orgId={TEST_ORG_ID} />
    </ToastProvider>,
    { session, orgId: TEST_ORG_ID },
  );

describe("WhatsApp settings helpers", () => {
  it("connectionState: setup → missing details → off → waiting for Meta → connected", () => {
    expect(connectionState(EMPTY)).toBe("not_configured");
    expect(connectionState({ ...EMPTY, configured: true })).toBe("missing_credentials");
    expect(connectionState({ ...CONNECTED, access_token: "" })).toBe("missing_credentials");
    expect(connectionState({ ...CONNECTED, is_active: false })).toBe("inactive");
    expect(connectionState({ ...CONNECTED, webhook_verified_at: null })).toBe("webhook_unverified");
    expect(connectionState(CONNECTED)).toBe("connected");
  });

  it("connectionDiff sends changed fields and typed secrets only — never an empty secret", () => {
    const draft = toConnectionDraft(CONNECTED);
    expect(draft.access_token).toBe("");
    expect(connectionDiff(CONNECTED, draft)).toEqual({});
    expect(connectionDiff(CONNECTED, { ...draft, app_id: " 66666 ", verify_token: "new-token" })).toEqual({ app_id: "66666", verify_token: "new-token" });
  });

  it("validDisplayPhone wants + and country code; profilePayload puts the chosen vertical first and keeps the rest", () => {
    expect(validDisplayPhone("+92 300 1234567")).toBe(true);
    expect(validDisplayPhone("")).toBe(true);
    for (const bad of ["03001234567", "+0123456789", "+92abc"]) expect(validDisplayPhone(bad)).toBe(false);
    expect(profilePayload(CONNECTED, { vertical: "LEGAL", greeting: " Hi " })).toEqual({ category_tags: ["LEGAL", "FINANCE"], localized_greeting: "Hi" });
    expect(profilePayload(CONNECTED, { vertical: "", greeting: "" })).toEqual({ category_tags: ["FINANCE"], localized_greeting: "" });
  });
});

describe("WhatsApp settings page", () => {
  it("is closed to roles without whatsapp.configure (team manager)", async () => {
    mockApi();
    renderPage(as("team_manager"));
    expect(screen.getByText("You can't see WhatsApp settings")).toBeInTheDocument();
  });

  it("not set up: explains, disables checks and going live until the details are saved", async () => {
    mockApi();
    const { container } = renderPage();
    expect(await screen.findByText("Not set up")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Verify connection" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Send test message" })).toBeDisabled();
    expect(await screen.findByText(/Your organization is in the sandbox/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go live" })).toBeDisabled();
    expect(screen.getByText("Save the WhatsApp Business Account ID and access token first.")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("saves only changed connection fields and typed secrets; secrets then show as Saved", async () => {
    const sent = mockApi({ config: { ...EMPTY, configured: true } });
    renderPage();
    const form = (await screen.findByRole("heading", { name: "Connection details" })).closest("div.rounded-card") as HTMLElement;
    fireEvent.change(within(form).getByLabelText("Business number"), { target: { value: "0300" } });
    expect(within(form).getByText(/Enter the number with \+ and country code/)).toBeInTheDocument();
    expect(within(form).getByRole("button", { name: "Save" })).toBeDisabled();
    fireEvent.change(within(form).getByLabelText("Business number"), { target: { value: "+92 300 1112222" } });
    fireEvent.change(within(form).getByLabelText("Phone number ID"), { target: { value: "1234567890" } });
    fireEvent.change(within(form).getByLabelText(/^Access token/), { target: { value: "EAAG-secret" } });
    fireEvent.click(within(form).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(sent).toEqual([["patch", { display_phone: "+923001112222", phone_number_id: "1234567890", access_token: "EAAG-secret" }]]),
    );
    expect(await screen.findByText("Connection details saved")).toBeInTheDocument();
    // The form starts clean from the saved data (it remounts on save).
    const saved = screen.getByRole("heading", { name: "Connection details" }).closest("div.rounded-card") as HTMLElement;
    const token = within(saved).getByLabelText(/^Access token/);
    expect(token).toHaveValue("");
    expect(token).toHaveAttribute("placeholder", "Leave empty to keep");
    expect(within(saved).getAllByText("Saved")).toHaveLength(1);
    expect(within(saved).getByText("All changes saved")).toBeInTheDocument();
  });

  it("a number the server stored as \"[PHONE]\" (FBG-067) counts as not saved and is explained", async () => {
    const sent = mockApi({ config: { ...CONNECTED, display_phone: "[PHONE]" } });
    renderPage();
    const field = await screen.findByLabelText("Business number");
    expect(field).toHaveValue("");
    expect(screen.getByText(/stored as "\[PHONE\]" by mistake/)).toBeInTheDocument();
    expect(screen.queryByText("[PHONE]", { exact: true })).not.toBeInTheDocument();
    // Other fields still save (no false "invalid number" block, no phone resent).
    fireEvent.change(screen.getByLabelText("App ID"), { target: { value: "99999" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Save" })[0]!);
    await waitFor(() => expect(sent).toEqual([["patch", { app_id: "99999" }]]));
  });

  it("shows server field errors on the field", async () => {
    mockApi({ config: CONNECTED });
    server.use(http.patch(apiUrl("/whatsapp/config/"), () => apiError(400, "validation_error", "Invalid", { app_id: ["Ensure this field has no more than 50 characters."] })));
    renderPage();
    const appId = await screen.findByLabelText("App ID");
    fireEvent.change(appId, { target: { value: "123456" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Save" })[0]!);
    expect(await screen.findByText("Ensure this field has no more than 50 characters.")).toBeInTheDocument();
  });

  it("verify connection: success, Meta refusal text, unreachable Meta in plain words", async () => {
    mockApi({ config: CONNECTED });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Verify connection" }));
    expect(await screen.findByText("Connection works")).toBeInTheDocument();

    server.use(http.post(apiUrl("/whatsapp/config/verify/"), () => HttpResponse.json({ ok: false, detail: "Meta API returned HTTP 401. Check your credentials." }, { status: 400 })));
    fireEvent.click(screen.getByRole("button", { name: "Verify connection" }));
    expect(await screen.findByText("Meta API returned HTTP 401. Check your credentials.")).toBeInTheDocument();

    server.use(http.post(apiUrl("/whatsapp/config/verify/"), () => HttpResponse.json({ ok: false, detail: "HTTPSConnectionPool(...)" }, { status: 502 })));
    fireEvent.click(screen.getByRole("button", { name: "Verify connection" }));
    expect(await screen.findByText("Meta couldn't be reached. Try again in a minute.")).toBeInTheDocument();
    expect(screen.queryByText(/HTTPSConnectionPool/)).not.toBeInTheDocument();
  });

  it("verify shows why Meta can't confirm the number (FBG-070) and confirms it without clearing typing", async () => {
    mockApi({
      config: { ...CONNECTED, receives_messages: false },
      verify: () => apiError(400, "whatsapp.number_taken", "x"),
    });
    renderPage();
    expect(await screen.findByText("Number not confirmed")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Verify connection" }));
    expect(await screen.findByText("Another organization already uses this number.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("App ID"), { target: { value: "99999" } });
    server.use(http.post(apiUrl("/whatsapp/config/verify/"), () => HttpResponse.json({ ok: true, receives_messages: true, detail: "ok" })));
    fireEvent.click(screen.getByRole("button", { name: "Verify connection" }));
    expect(await screen.findByText("Connected")).toBeInTheDocument();
    expect(screen.getByLabelText("App ID")).toHaveValue("99999");
  });

  it("automatic and AI replies can be switched; AI needs automatic replies (FBG-066)", async () => {
    const sent = mockApi({ config: CONNECTED });
    renderPage();
    fireEvent.click(await screen.findByRole("switch", { name: "AI replies" }));
    expect(await screen.findByText("AI replies turned off")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch", { name: "Automatic replies" }));
    expect(await screen.findByText("Turn on automatic replies to use AI replies.")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "AI replies" })).toBeDisabled();
    expect(sent).toEqual([["patch", { ai_enabled: false }], ["patch", { auto_reply_enabled: false }]]);
  });

  it("a failed run shows the safe reason (FBG-068)", async () => {
    mockApi({ config: CONNECTED, provisioning: record({ operational_mode: "failed", last_step: "waba", error_detail: "Meta refused the request (HTTP 400)." }) });
    renderPage();
    expect(await screen.findByText("Reason: Meta refused the request (HTTP 400).")).toBeInTheDocument();
  });

  it("test message goes to the member's own number and reports the result", async () => {
    mockApi({ config: CONNECTED, test: () => HttpResponse.json({ ok: false, detail: "boom" }, { status: 502 }) });
    renderPage();
    expect(await screen.findByText(/The test message goes to your own number/)).toHaveTextContent("+92 300 1234567");
    fireEvent.click(screen.getByRole("button", { name: "Send test message" }));
    expect(await screen.findByText("Test message not sent")).toBeInTheDocument();
    expect(screen.getByText(/WhatsApp didn't accept the message/)).toBeInTheDocument();
  });

  it("turning the integration off asks first, then saves is_active=false", async () => {
    const sent = mockApi({ config: CONNECTED });
    renderPage();
    expect(await screen.findByText("Connected")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch", { name: "WhatsApp integration" }));
    const dialog = await screen.findByRole("dialog", { name: "Turn off the WhatsApp integration?" });
    expect(sent).toEqual([]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Turn off" }));
    await waitFor(() => expect(sent).toEqual([["patch", { is_active: false }]]));
    expect(await screen.findByText("Turned off")).toBeInTheDocument();
  });

  it("business profile saves greeting + category; Send to Meta waits for saved changes", async () => {
    const sent = mockApi({ config: CONNECTED });
    renderPage();
    const greeting = await screen.findByLabelText("Greeting");
    expect(greeting).toHaveValue("Salaam!");
    expect(screen.getByRole("radio", { name: "Real estate" })).toBeChecked();
    fireEvent.change(greeting, { target: { value: "Welcome to Acme Realty" } });
    fireEvent.click(screen.getByRole("radio", { name: "Legal" }));
    expect(screen.getByRole("button", { name: "Send to Meta" })).toBeDisabled();
    const profile = screen.getByRole("heading", { name: "Business profile" }).closest("div.rounded-card") as HTMLElement;
    fireEvent.click(within(profile).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(sent).toEqual([["patch", { category_tags: ["LEGAL", "FINANCE"], localized_greeting: "Welcome to Acme Realty" }]]),
    );
    await waitFor(() => expect(screen.getByRole("button", { name: "Send to Meta" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Send to Meta" }));
    await waitFor(() => expect(sent.at(-1)).toEqual(["sync", null]));
  });

  it("greeting over 256 characters can't be saved", async () => {
    mockApi({ config: CONNECTED });
    renderPage();
    fireEvent.change(await screen.findByLabelText("Greeting"), { target: { value: "x".repeat(257) } });
    expect(screen.getByText("Keep the greeting to 256 characters.")).toBeInTheDocument();
  });

  it("going live: confirm starts provisioning and shows progress", async () => {
    const sent = mockApi({ config: CONNECTED });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Go live" }));
    const dialog = await screen.findByRole("dialog", { name: "Go live with your WhatsApp number?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Go live" }));
    await waitFor(() => expect(sent).toEqual([["provisioning start", null]]));
    expect(await screen.findByText(/This usually takes a few minutes/)).toBeInTheDocument();
    const steps = screen.getByRole("list", { name: "Steps" });
    expect(within(steps).getAllByRole("listitem")[0]).toHaveTextContent("In progress");
  });

  it("failed run: shows the step, never the raw error (it can hold the token — FBG-068); Try again posts retry", async () => {
    const sent = mockApi({
      config: CONNECTED,
      provisioning: record({ operational_mode: "failed", last_step: "webhook", waba_verified_at: "2026-12-01T09:00:00Z", error_detail: "Network error: /v18.0/1?access_token=EAAG-secret" }),
    });
    renderPage();
    expect(await screen.findByText("Going live stopped")).toBeInTheDocument();
    expect(screen.queryByText(/EAAG-secret/)).not.toBeInTheDocument();
    const steps = screen.getByRole("list", { name: "Steps" });
    const items = within(steps).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent(/Done/);
    expect(items[1]).toHaveTextContent("Stopped here");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(sent).toEqual([["provisioning retry", null]]));
  });

  it("live organizations see no go-live button", async () => {
    mockApi({ config: CONNECTED, provisioning: record({ operational_mode: "production", last_step: "complete", data_migrated_at: "2026-12-01T09:05:00Z", sandbox_leads_migrated: 4 }) });
    renderPage();
    expect(await screen.findByText("You're live")).toBeInTheDocument();
    expect(screen.getByText(/Moved 4 leads/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Go live" })).not.toBeInTheDocument();
  });
});

describe("Settings hub", () => {
  const renderHub = (session: ReturnType<typeof as>) =>
    renderWithProviders(<SettingsPage orgId={TEST_ORG_ID} />, { session, orgId: TEST_ORG_ID });

  it("owner: every area opens in /w, none on an old page (FE-LEG-002)", async () => {
    const { container } = renderHub(as("owner"));
    expect(screen.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/settings/whatsapp`);
    for (const link of screen.getAllByRole("link")) expect(link.getAttribute("href")).toMatch(new RegExp(`^/w/${TEST_ORG_ID}/`));
    expect(await axe(container)).toHaveNoViolations();
  });

  it("client-account owner: the same areas; nothing old or promised for later", () => {
    renderHub(as("owner", "client"));
    expect(screen.getByRole("link", { name: /Organization profile/ })).toBeInTheDocument();
    expect(screen.queryByText(/^(Soon|Old version)$/)).not.toBeInTheDocument();
  });

  it("agents can't open settings", () => {
    renderHub(as("agent", "agent"));
    expect(screen.getByText("You can't change settings")).toBeInTheDocument();
  });
});
