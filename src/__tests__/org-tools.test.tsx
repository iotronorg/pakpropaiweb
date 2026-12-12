/**
 * FE-ORG-P3 — SCR-ORG-106 Payments, 107 API keys, 108 Integrations, 903 Compliance in /w, against pakpropai
 * after backend session 59: FBG-172 (payment settings and API keys by membership, coded refusals), FBG-173
 * (inventory action shapes, `inventory.invalid_resolution`), KI-148 (organizations erase only their own customers).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import {
  ApiKeysPage,
  IntegrationDetailPage,
  IntegrationsPage,
  OrgCompliancePage,
  PaymentsPage,
  SettingsPage,
  connectionBody,
  emptyConnection,
  keyState,
  missingForGateway,
  paymentBody,
  paymentForm,
  testReason,
  validBaseUrl,
  type ApiKeyList,
  type ExternalPlatformConnection,
  type OrgPaymentSettings,
} from "@/features/settings";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import type { OrgRole } from "@/lib/session/types";

const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockSearch = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
  usePathname: () => "/w/org/settings",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

setupMswServer();

const DEAL_LOCK = { feature_deal_lock: true };
const render = (ui: React.ReactElement, role: OrgRole = "owner", features: Record<string, boolean> = {}) =>
  renderWithProviders(<ToastProvider>{ui}</ToastProvider>, { session: makeSession({ account: "client", role, features }), orgId: TEST_ORG_ID });

beforeEach(() => {
  mockSearch = "";
  mockPush.mockReset();
  mockReplace.mockReset();
});

const STORED: OrgPaymentSettings = {
  gateway: "safepay",
  safepay_merchant_key: "mk_live",
  safepay_secret_key: "__configured__",
  safepay_environment: "production",
  bsecure_client_id: "",
  bsecure_client_secret: "",
  bsecure_environment: "sandbox",
  jazzcash_number: "",
  easypaisa_number: "",
  bank_account_number: "",
  bank_account_name: "",
};

function apiKey(over: Partial<ApiKeyList> = {}): ApiKeyList {
  return {
    id: "k1",
    name: "HubSpot",
    key_prefix: "rtk_abc_********************",
    scopes: ["leads:read"],
    is_active: true,
    created_at: "2026-12-01T10:00:00Z",
    last_used_at: null,
    expires_at: null,
    ...over,
  };
}

function connection(over: Partial<ExternalPlatformConnection> = {}): ExternalPlatformConnection {
  return {
    id: "c1",
    platform: "zameen",
    api_key: "••••••",
    api_secret: "",
    base_url: "",
    is_active: true,
    sync_direction: "inbound",
    conflict_resolution: "manual",
    last_synced_at: null,
    sync_status: "idle",
    error_detail: "",
    field_mappings: {},
    created_at: "2026-12-01T10:00:00Z",
    ...over,
  };
}

const paged = <T,>(results: T[]) => ({ count: results.length, next: null, previous: null, results });

/* ── Helpers ─────────────────────────────────────────────────────────────── */

describe("helpers", () => {
  it("payment body: trimmed, an empty secret left out; required fields per gateway", () => {
    const f = { ...paymentForm(STORED), bank_account_name: "  Acme  " };
    expect(f.safepay_secret_key).toBe("");
    const body = paymentBody(f);
    expect(body).not.toHaveProperty("safepay_secret_key");
    expect(body.bank_account_name).toBe("Acme");
    expect(missingForGateway(f, STORED)).toEqual([]);
    expect(missingForGateway({ ...f, gateway: "bsecure" }, STORED)).toEqual(["bsecure_client_id", "bsecure_client_secret"]);
    expect(missingForGateway({ ...f, gateway: "manual" }, STORED)).toEqual([]);
  });

  it("key state, base URL and connection body", () => {
    const now = Date.parse("2026-12-10T00:00:00Z");
    expect(keyState(apiKey(), now)).toBe("active");
    expect(keyState(apiKey({ expires_at: "2026-12-09T00:00:00Z" }), now)).toBe("expired");
    expect(keyState(apiKey({ is_active: false }), now)).toBe("revoked");
    expect(validBaseUrl("")).toBe(true);
    expect(validBaseUrl("https://feed.example.com/v1")).toBe(true);
    expect(validBaseUrl("http://feed.example.com")).toBe(false);
    expect(validBaseUrl("not a url")).toBe(false);
    expect(testReason("inventory.portal_auth")).toBe("auth");
    expect(testReason("inventory.portal_bad_response")).toBe("bad_response");
    expect(testReason("inventory.portal_something_new")).toBe("other");
    expect(testReason("billing.forbidden")).toBe("other");
    expect(testReason(undefined)).toBe("other");
    expect(connectionBody({ ...emptyConnection, api_key: " k " })).toEqual({
      platform: "zameen",
      base_url: "",
      sync_direction: "inbound",
      conflict_resolution: "manual",
      is_active: true,
      api_key: "k",
    });
  });
});

/* ── Hub ─────────────────────────────────────────────────────────────────── */

describe("Settings hub", () => {
  it("owners and org admins see API keys, integrations and compliance; payments only while deal lock is on", () => {
    const first = render(<SettingsPage orgId={TEST_ORG_ID} />, "org_admin");
    expect(screen.getByRole("link", { name: /API keys/ })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/settings/api-keys`);
    expect(screen.getByRole("link", { name: /Integrations/ })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/settings/integrations`);
    expect(screen.getByRole("link", { name: /Compliance/ })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/settings/compliance`);
    expect(screen.queryByRole("link", { name: /Deal payments/ })).not.toBeInTheDocument();
    first.unmount();
    render(<SettingsPage orgId={TEST_ORG_ID} />, "owner", DEAL_LOCK);
    expect(screen.getByRole("link", { name: /Deal payments/ })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/settings/payments`);
  });
});

/* ── SCR-ORG-107 API keys ────────────────────────────────────────────────── */

describe("SCR-ORG-107 API keys", () => {
  it("lists keys; a new key is created with its scopes and shown once", async () => {
    const bodies: unknown[] = [];
    let keys = [apiKey(), apiKey({ id: "k2", name: "Old site", is_active: false })];
    server.use(
      http.get(apiUrl("/external/keys/"), () => HttpResponse.json(keys)),
      http.post(apiUrl("/external/keys/"), async ({ request }) => {
        bodies.push(await request.json());
        keys = [apiKey({ id: "k3", name: "Website", scopes: ["leads:read", "inventory:read"] }), ...keys];
        return HttpResponse.json(
          { id: "k3", name: "Website", token: "rtk_secret_token", key_hint: "rtk_x", scopes: ["leads:read", "inventory:read"], expires_at: null, warning: "w" },
          { status: 201 },
        );
      }),
    );
    const { container } = render(<ApiKeysPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("HubSpot")).toBeInTheDocument();
    expect(screen.getByText("Revoked")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Revoke/ })).toHaveLength(1);
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("button", { name: "New key" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Create key" }));
    expect(await within(dialog).findByText("Give the key a name.")).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Name/), { target: { value: " Website " } });
    fireEvent.click(within(dialog).getByLabelText(/Read listings/));
    fireEvent.click(within(dialog).getByRole("button", { name: "Create key" }));

    const shown = await screen.findByRole("dialog", { name: "Website is ready" });
    expect(within(shown).getByLabelText("API key")).toHaveValue("rtk_secret_token");
    expect(within(shown).getByText(/only time the key is shown/)).toBeInTheDocument();
    expect(bodies).toEqual([{ name: "Website", scopes: ["leads:read", "inventory:read"] }]);
    fireEvent.click(within(shown).getByRole("button", { name: "I've saved it" }));
    await waitFor(() => expect(screen.queryByDisplayValue("rtk_secret_token")).not.toBeInTheDocument());
  });

  it("revokes after confirmation", async () => {
    let deleted = "";
    server.use(
      http.get(apiUrl("/external/keys/"), () => HttpResponse.json([apiKey()])),
      http.delete(apiUrl("/external/keys/:id/"), ({ params }) => ((deleted = String(params.id)), new HttpResponse(null, { status: 204 }))),
    );
    render(<ApiKeysPage orgId={TEST_ORG_ID} />);
    fireEvent.click(await screen.findByRole("button", { name: "Revoke HubSpot" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Revoke" }));
    await waitFor(() => expect(deleted).toBe("k1"));
    expect(await screen.findByText("HubSpot revoked.")).toBeInTheDocument();
  });

  it("other roles see why, and nothing is requested", async () => {
    let asked = false;
    server.use(http.get(apiUrl("/external/keys/"), () => ((asked = true), HttpResponse.json([]))));
    render(<ApiKeysPage orgId={TEST_ORG_ID} />, "team_manager");
    expect(await screen.findByText("You can't manage API keys")).toBeInTheDocument();
    expect(asked).toBe(false);
  });
});

/* ── SCR-ORG-106 Payments ────────────────────────────────────────────────── */

describe("SCR-ORG-106 Payments", () => {
  it("while deal lock is off it says so and asks nothing", async () => {
    let asked = false;
    server.use(http.get(apiUrl("/billing/payment-settings/"), () => ((asked = true), HttpResponse.json(STORED))));
    render(<PaymentsPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("Deal lock is off")).toBeInTheDocument();
    expect(asked).toBe(false);
  });

  it("shows the stored secret as saved, keeps it when left empty, and explains a refusal", async () => {
    const bodies: Record<string, string>[] = [];
    server.use(
      http.get(apiUrl("/billing/payment-settings/"), () => HttpResponse.json(STORED)),
      http.patch(apiUrl("/billing/payment-settings/"), async ({ request }) => {
        const body = (await request.json()) as Record<string, string>;
        bodies.push(body);
        return bodies.length === 1
          ? apiError(400, "payment_settings.invalid", "Unknown gateway.")
          : HttpResponse.json({ saved: true });
      }),
    );
    const { container } = render(<PaymentsPage orgId={TEST_ORG_ID} />, "owner", DEAL_LOCK);
    const merchant = await screen.findByLabelText(/Merchant key/);
    expect(merchant).toHaveValue("mk_live");
    expect(screen.getByText(/Leave empty to keep the saved secret/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.change(screen.getByLabelText(/Account holder name/), { target: { value: "Acme Realty" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/One of the values isn't accepted/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Payment settings saved.")).toBeInTheDocument();
    expect(bodies[1]).not.toHaveProperty("safepay_secret_key");
    expect(bodies[1]).toMatchObject({ gateway: "safepay", safepay_merchant_key: "mk_live", bank_account_name: "Acme Realty" });
  });

  it("a new secret is sent once and the box is cleared after saving", async () => {
    const bodies: Record<string, string>[] = [];
    server.use(
      http.get(apiUrl("/billing/payment-settings/"), () => HttpResponse.json(STORED)),
      http.patch(apiUrl("/billing/payment-settings/"), async ({ request }) => {
        bodies.push((await request.json()) as Record<string, string>);
        return HttpResponse.json({ saved: true });
      }),
    );
    render(<PaymentsPage orgId={TEST_ORG_ID} />, "owner", DEAL_LOCK);
    fireEvent.change(await screen.findByLabelText(/Secret key/), { target: { value: " sk_new " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Payment settings saved.")).toBeInTheDocument();
    expect(bodies[0]).toMatchObject({ safepay_secret_key: "sk_new" });
    await waitFor(() => expect(screen.getByLabelText(/Secret key/)).toHaveValue(""));
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("an online gateway needs its keys before saving", async () => {
    let patched = false;
    server.use(
      http.get(apiUrl("/billing/payment-settings/"), () => HttpResponse.json({ ...STORED, gateway: "manual", safepay_secret_key: "" })),
      http.patch(apiUrl("/billing/payment-settings/"), () => ((patched = true), HttpResponse.json({ saved: true }))),
    );
    render(<PaymentsPage orgId={TEST_ORG_ID} />, "org_admin", DEAL_LOCK);
    fireEvent.click(await screen.findByLabelText(/^bSecure/));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findAllByText("Needed for this gateway.")).toHaveLength(2);
    expect(patched).toBe(false);
  });
});

/* ── SCR-ORG-108 Integrations ────────────────────────────────────────────── */

describe("SCR-ORG-108 Integrations", () => {
  it("lists connections; a custom feed needs an https address; adding opens the new connection", async () => {
    const bodies: unknown[] = [];
    server.use(
      http.get(apiUrl("/inventory/connections/"), () => HttpResponse.json(paged([connection()]))),
      http.post(apiUrl("/inventory/connections/"), async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(connection({ id: "c9", platform: "custom" }), { status: 201 });
      }),
    );
    const { container } = render(<IntegrationsPage orgId={TEST_ORG_ID} />);
    const link = await screen.findByRole("link", { name: /Zameen/ });
    expect(link).toHaveAttribute("href", `/w/${TEST_ORG_ID}/settings/integrations/c1`);
    expect(link).toHaveTextContent("Never synced");
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("button", { name: "Add connection" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("combobox", { name: /Portal/ }));
    fireEvent.click(await screen.findByRole("option", { name: "Your own feed" }));
    fireEvent.change(within(dialog).getByLabelText(/API key/), { target: { value: "abc" } });
    fireEvent.change(within(dialog).getByLabelText(/Feed address/), { target: { value: "http://feed.example.com" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add connection" }));
    expect(await within(dialog).findByText("Enter an https address.")).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Feed address/), { target: { value: "https://feed.example.com" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add connection" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/settings/integrations/c9`));
    expect(bodies).toEqual([
      { platform: "custom", base_url: "https://feed.example.com", sync_direction: "inbound", conflict_resolution: "manual", is_active: true, api_key: "abc" },
    ]);
  });

  it("conflicts: choosing a version settles it", async () => {
    mockSearch = "tab=conflicts";
    const resolutions: unknown[] = [];
    const alert = {
      id: "a1",
      org: TEST_ORG_ID,
      connection: "c1",
      property: "p1",
      external_delta: { price: 1, title: "x" },
      internal_state: {},
      resolution: "pending" as const,
      created_at: "2026-12-01T10:00:00Z",
      resolved_at: null,
      resolved_by: null,
    };
    server.use(
      http.get(apiUrl("/inventory/connections/"), () => HttpResponse.json(paged([]))),
      http.get(apiUrl("/inventory/conflicts/"), () => HttpResponse.json(paged([alert]))),
      http.patch(apiUrl("/inventory/conflicts/a1/resolve/"), async ({ request }) => {
        resolutions.push(await request.json());
        return HttpResponse.json({ ...alert, resolution: "internal_wins", resolved_at: "2026-12-02T00:00:00Z" });
      }),
    );
    render(<IntegrationsPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("Changed on the portal: price, title")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open listing" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/listings/p1`);
    fireEvent.click(screen.getByRole("button", { name: "Keep ours" }));
    expect(await screen.findByText("Conflict settled.")).toBeInTheDocument();
    expect(resolutions).toEqual([{ resolution: "internal_wins" }]);
  });

  it("detail: a test with no listings says so; sync starts; deliveries listed; the saved key is kept", async () => {
    const patches: unknown[] = [];
    let synced = false;
    server.use(
      http.get(apiUrl("/inventory/connections/c1/"), () => HttpResponse.json(connection({ last_synced_at: "2026-12-01T10:00:00Z" }))),
      http.get(apiUrl("/inventory/connections/c1/logs/"), () =>
        HttpResponse.json([{ id: "l1", event_type: "listing.updated", payload: {}, status: "delivered", attempt_count: 1, delivered_at: "2026-12-01T10:00:00Z", error_detail: "", created_at: "2026-12-01T10:00:00Z" }]),
      ),
      http.post(apiUrl("/inventory/connections/c1/test/"), () => HttpResponse.json({ status: "connected", detail: "Got 0 listing(s)", listings: 0 })),
      http.post(apiUrl("/inventory/connections/c1/sync/"), () => ((synced = true), HttpResponse.json({ detail: "Sync queued." }, { status: 202 }))),
      http.patch(apiUrl("/inventory/connections/c1/"), async ({ request }) => {
        patches.push(await request.json());
        return HttpResponse.json(connection({ sync_direction: "bidirectional" }));
      }),
    );
    const { container } = render(<IntegrationDetailPage orgId={TEST_ORG_ID} id="c1" />);
    expect(await screen.findByRole("heading", { level: 1, name: /Zameen/ })).toBeInTheDocument();
    expect(await screen.findByText("listing.updated")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("button", { name: "Test" }));
    expect(await screen.findByText("No listings came back")).toBeInTheDocument();
    expect(screen.getByText("The portal accepted the key, but this account has no listings yet.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sync now" }));
    expect(await screen.findByText("Sync started.")).toBeInTheDocument();
    expect(synced).toBe(true);

    fireEvent.click(screen.getByRole("combobox", { name: /Direction/ }));
    fireEvent.click(await screen.findByRole("option", { name: "Both ways" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Connection saved.")).toBeInTheDocument();
    expect(patches).toEqual([{ platform: "zameen", base_url: "", sync_direction: "bidirectional", conflict_resolution: "manual", is_active: true }]);
  });

  it("a failed test says why (KI-149), and replaces an earlier result", async () => {
    let answer: Record<string, unknown> = { status: "error", code: "inventory.portal_auth", detail: "The platform refused the key." };
    server.use(
      http.get(apiUrl("/inventory/connections/c1/"), () => HttpResponse.json(connection())),
      http.get(apiUrl("/inventory/connections/c1/logs/"), () => HttpResponse.json([])),
      http.post(apiUrl("/inventory/connections/c1/test/"), () => HttpResponse.json(answer)),
    );
    const { container } = render(<IntegrationDetailPage orgId={TEST_ORG_ID} id="c1" />);
    expect(await screen.findByRole("heading", { level: 1, name: /Zameen/ })).toBeInTheDocument();
    const runTest = async (body: string) => {
      fireEvent.click(screen.getByRole("button", { name: "Test" }));
      expect(await screen.findByText(body)).toBeInTheDocument();
    };

    await runTest("The portal refused the key. Check it, save it again, then test.");
    expect(screen.getByText("The portal couldn't be read")).toBeInTheDocument();
    expect(screen.queryByText("No listings came back")).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    for (const [code, body] of [
      ["inventory.portal_not_found", "Nothing answers at the feed address. Check the address."],
      ["inventory.portal_rejected", "The portal rejected the request. Check the key, the address and the field mapping."],
      ["inventory.portal_unreachable", "The portal couldn't be reached. Try again in a few minutes."],
      ["inventory.portal_bad_response", "The address answered, but not with a listing feed. Check the address."],
    ]) {
      answer = { status: "error", code, detail: "x" };
      await runTest(body);
    }
    // An older backend answers `error` without a code.
    answer = { status: "error", detail: "The platform could not be reached." };
    await runTest("Check the key and address, then try again.");

    answer = { status: "connected", detail: "Got 1 listing(s)", listings: 1 };
    await runTest("It returned listings with this key.");
    expect(screen.queryByText("The portal couldn't be read")).not.toBeInTheDocument();
  });

  it("other roles see why, and nothing is requested", async () => {
    let asked = false;
    server.use(http.get(apiUrl("/inventory/connections/"), () => ((asked = true), HttpResponse.json(paged([])))));
    render(<IntegrationsPage orgId={TEST_ORG_ID} />, "sales_manager");
    expect(await screen.findByText("You can't manage integrations")).toBeInTheDocument();
    expect(asked).toBe(false);
  });
});

/* ── SCR-ORG-903 Compliance ──────────────────────────────────────────────── */

describe("SCR-ORG-903 Compliance", () => {
  const screening = {
    screening_id: "s1",
    screened_name: "Ali Khan",
    id_number_prefix: "3520",
    list_source: "OFAC",
    match_type: "fuzzy",
    risk_score: 72,
    deal_lock_id: null,
    org_id: TEST_ORG_ID,
    status: "flagged",
    screened_at: "2026-12-01T10:00:00Z",
    reviewed_by_id: null,
    reviewed_at: null,
    review_note: "",
  };

  function compliance(opts: { rtbf?: (body: unknown) => Response; onRtbfList?: () => void } = {}) {
    server.use(
      http.get(apiUrl("/compliance/pii-detections/summary/"), () => HttpResponse.json({ phone: 3, cnic: 1 })),
      http.get(apiUrl("/compliance/screenings/"), () => HttpResponse.json([screening])),
      http.get(apiUrl("/compliance/privacy-audit/"), () =>
        HttpResponse.json([{ id: 1, action: "erasure_initiated", actor_id: null, subject_identifier: "h", jurisdiction: "PK", regulation: "PDPA", details: {}, is_sensitive: true, created_at: "2026-12-01T10:00:00Z" }]),
      ),
      http.get(apiUrl("/compliance/rtbf/"), () => {
        opts.onRtbfList?.();
        return HttpResponse.json({ count: 1, limit: 20, offset: 0, results: [{ id: "r1", status: "completed", regulation: "PDPA", request_source: "api", requested_at: "2026-12-01T10:00:00Z", completed_at: "2026-12-01T11:00:00Z" }] });
      }),
      http.post(apiUrl("/compliance/rtbf/initiate/"), async ({ request }) => {
        const body = await request.json();
        return opts.rtbf ? opts.rtbf(body) : HttpResponse.json({ request_id: "r2" }, { status: 202 });
      }),
    );
  }

  it("shows detections and screenings in the admin console's words", async () => {
    compliance();
    const { container } = render(<OrgCompliancePage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("Phone numbers")).toBeInTheDocument();
    expect(await screen.findByText("Ali Khan")).toBeInTheDocument();
    expect(screen.getByText(/Similar name/)).toBeInTheDocument();
    expect(screen.getByText("Flagged")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("privacy log: what happened and under which law", async () => {
    mockSearch = "tab=privacy";
    compliance();
    render(<OrgCompliancePage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("Erasure started")).toBeInTheDocument();
    expect(screen.getByText(/PDPA · PK/)).toBeInTheDocument();
  });

  it("erasure: validated, confirmed, refusals explained; the owner sees the requests", async () => {
    mockSearch = "tab=erasure";
    const phones: unknown[] = [];
    compliance({
      rtbf: (body) => {
        phones.push(body);
        return apiError(400, "rtbf.unknown_customer", "No such customer.");
      },
    });
    render(<OrgCompliancePage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("Requested", { exact: false })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Customer phone number/), { target: { value: "0300 123" } });
    fireEvent.click(screen.getByRole("button", { name: "Erase data" }));
    expect(await screen.findByText(/Enter the number in international format/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Customer phone number/), { target: { value: "+92 300 1234567" } });
    fireEvent.click(screen.getByRole("button", { name: "Erase data" }));
    const dialog = await screen.findByRole("dialog", { name: /\+923001234567/ });
    fireEvent.click(within(dialog).getByRole("button", { name: "Erase for good" }));
    expect(await screen.findByText("No customer has this number.")).toBeInTheDocument();
    expect(phones).toEqual([{ phone_e164: "+923001234567" }]);
  });

  it("org admins can start an erasure but don't ask for the owner's request list", async () => {
    mockSearch = "tab=erasure";
    let listed = false;
    compliance({ onRtbfList: () => (listed = true) });
    render(<OrgCompliancePage orgId={TEST_ORG_ID} />, "org_admin");
    expect(await screen.findByLabelText(/Customer phone number/)).toBeInTheDocument();
    expect(screen.queryByText("Erasure requests")).not.toBeInTheDocument();
    expect(listed).toBe(false);
  });

  it("other roles see why", async () => {
    render(<OrgCompliancePage orgId={TEST_ORG_ID} />, "agent");
    expect(await screen.findByText("You can't see compliance records")).toBeInTheDocument();
  });
});
