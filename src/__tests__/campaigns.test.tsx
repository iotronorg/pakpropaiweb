/**
 * FE-CAMP-001 — SCR-ORG-096 Campaigns, SCR-ORG-097 New campaign, SCR-ORG-098 Campaign detail against
 * pakpropai apps/campaigns/views.py after backend session 58 (FBG-171): membership scope (owner, org admin),
 * coded `campaigns.*` refusals, 409 `whatsapp.not_configured` on send.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { ORG_NAV, visibleNav } from "@/components/layout/workspace/nav";
import {
  CampaignDetailPage,
  CampaignsPage,
  NewCampaignPage,
  fillBody,
  toComponents,
  unsupported,
  valueCount,
  valuesFrom,
  type Campaign,
  type CampaignTemplate,
} from "@/features/campaigns";
import { capabilitiesFor } from "@/lib/permissions/capabilities";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import type { OrgRole } from "@/lib/session/types";

const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockSearch = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
  usePathname: () => "/w/org/campaigns",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

setupMswServer();

const OFFER: CampaignTemplate = {
  name: "december_offer",
  language: "en",
  category: "MARKETING",
  body_preview: "",
  components: [{ type: "BODY", text: "Hi! {{1}} homes from {{2}} this month." }],
};
const HELLO: CampaignTemplate = { name: "hello", language: "en", category: "MARKETING", body_preview: "Hello from us", components: [] };
const PHOTO: CampaignTemplate = {
  name: "photo_offer",
  language: "en",
  category: "MARKETING",
  body_preview: "Look",
  components: [{ type: "HEADER", format: "IMAGE" }, { type: "BODY", text: "Look" }],
};

function campaign(over: Partial<Campaign> = {}): Campaign {
  return {
    id: "c1",
    name: "December push",
    message_template: "",
    audience_filter: "warm",
    meta_template_name: "december_offer",
    meta_template_language: "en",
    meta_template_components: [{ type: "body", parameters: [{ type: "text", text: "DHA" }, { type: "text", text: "PKR 2 crore" }] }],
    messaging_tier: 1,
    budget_min: null,
    budget_max: null,
    area_interest: "Lahore",
    scheduled_at: null,
    status: "draft",
    recipient_count: 0,
    sent_count: 0,
    failed_count: 0,
    sent_at: null,
    created_by: "u1",
    created_by_name: "Sana",
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
    ...over,
  };
}

const page = (results: Campaign[]) => ({ count: results.length, next: null, previous: null, results });
const render = (ui: React.ReactElement, role: OrgRole = "owner") =>
  renderWithProviders(<ToastProvider>{ui}</ToastProvider>, { session: makeSession({ account: "client", role }), orgId: TEST_ORG_ID });

beforeEach(() => {
  mockSearch = "";
  mockPush.mockReset();
  mockReplace.mockReset();
});

describe("template helpers", () => {
  it("count values, fill the preview, build Meta's components and read them back", () => {
    expect(valueCount(OFFER)).toBe(2);
    expect(valueCount(HELLO)).toBe(0);
    expect(fillBody(OFFER, ["DHA"])).toBe("Hi! DHA homes from {{2}} this month.");
    expect(toComponents([" DHA ", "PKR 2 crore"])).toEqual([{ type: "body", parameters: [{ type: "text", text: "DHA" }, { type: "text", text: "PKR 2 crore" }] }]);
    expect(toComponents([])).toEqual([]);
    expect(valuesFrom(campaign().meta_template_components)).toEqual(["DHA", "PKR 2 crore"]);
    expect(valuesFrom(null)).toEqual([]);
    expect(unsupported(PHOTO)).toBe(true);
    expect(unsupported(OFFER)).toBe(false);
  });
});

describe("workspace nav", () => {
  it("campaigns is a built /w item for owners and org admins only", () => {
    expect(ORG_NAV.find((i) => i.key === "campaigns")).toMatchObject({ ready: true, anyOf: ["campaigns.manage"] });
    const seen = (role: OrgRole) =>
      visibleNav(capabilitiesFor(makeSession({ account: "client", role }), { orgId: TEST_ORG_ID }), { includePlanned: false }).some((i) => i.key === "campaigns");
    expect(seen("owner")).toBe(true);
    expect(seen("org_admin")).toBe(true);
    for (const role of ["team_manager", "sales_manager", "crm_operator", "agent", "viewer"] as OrgRole[]) expect(seen(role)).toBe(false);
  });
});

describe("SCR-ORG-096 Campaigns", () => {
  it("lists campaigns with status, audience and delivery; filters by status", async () => {
    const statuses: (string | null)[] = [];
    server.use(
      http.get(apiUrl("/campaigns/"), ({ request }) => {
        const status = new URL(request.url).searchParams.get("status");
        statuses.push(status);
        return HttpResponse.json(
          page(status ? [] : [campaign(), campaign({ id: "c2", name: "Spring", status: "sent", recipient_count: 40, sent_count: 38, area_interest: null, audience_filter: "all" })]),
        );
      }),
    );
    const { container } = render(<CampaignsPage orgId={TEST_ORG_ID} />);
    const table = await screen.findByRole("table", { name: "Campaigns" });
    const rows = within(table).getAllByRole("row");
    expect(rows[1]).toHaveTextContent("December push");
    expect(rows[1]).toHaveTextContent("december offer");
    expect(rows[1]).toHaveTextContent("Warm leads · interested in “Lahore”");
    expect(rows[1]).toHaveTextContent("Draft");
    expect(rows[2]).toHaveTextContent("38 of 40");
    expect(within(rows[1]).getByRole("link", { name: "December push" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/campaigns/c1`);
    expect(screen.getByRole("link", { name: "New campaign" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/campaigns/new`);
    expect(await axe(container)).toHaveNoViolations();
    expect(statuses).toEqual([null]);
  });

  it("a status filter with nothing in it says so", async () => {
    mockSearch = "status=sent";
    server.use(http.get(apiUrl("/campaigns/"), ({ request }) => HttpResponse.json(page(new URL(request.url).searchParams.get("status") === "sent" ? [] : [campaign()]))));
    render(<CampaignsPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("No campaigns with this status")).toBeInTheDocument();
  });

  it("other roles see why, and nothing is requested", async () => {
    let asked = false;
    server.use(http.get(apiUrl("/campaigns/"), () => ((asked = true), HttpResponse.json(page([])))));
    render(<CampaignsPage orgId={TEST_ORG_ID} />, "team_manager");
    expect(await screen.findByText("Campaigns are for owners and admins")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "New campaign" })).not.toBeInTheDocument();
    expect(asked).toBe(false);
  });
});

describe("SCR-ORG-097 New campaign", () => {
  it("needs a name, a template and every value; saves a draft with Meta's components and opens it", async () => {
    const bodies: unknown[] = [];
    server.use(
      http.get(apiUrl("/campaigns/templates/"), () => HttpResponse.json([OFFER, HELLO, PHOTO])),
      http.post(apiUrl("/campaigns/"), async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(campaign({ id: "new-1" }), { status: 201 });
      }),
    );
    const { container } = render(<NewCampaignPage orgId={TEST_ORG_ID} />);
    const save = await screen.findByRole("button", { name: "Save draft" });
    expect(screen.getByText("Only leads who may be contacted")).toBeInTheDocument();
    fireEvent.click(save);
    expect(await screen.findByText("Give the campaign a name.")).toBeInTheDocument();
    expect(screen.getByText("Choose a template.")).toBeInTheDocument();
    expect(bodies).toEqual([]);

    fireEvent.change(screen.getByLabelText(/Campaign name/), { target: { value: "December push" } });
    fireEvent.click(screen.getByRole("combobox", { name: /Template/ }));
    fireEvent.click(await screen.findByRole("option", { name: "photo offer" }));
    expect(await screen.findByText(/needs a picture, document or link values/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("combobox", { name: /Template/ }));
    fireEvent.click(await screen.findByRole("option", { name: "december offer" }));
    expect(screen.getByText("Hi! {{1}} homes from {{2}} this month.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Value 1/), { target: { value: "DHA" } });
    fireEvent.click(save);
    expect(await screen.findByText("Fill in this value.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Value 2/), { target: { value: "PKR 2 crore" } });
    expect(screen.getByText("Hi! DHA homes from PKR 2 crore this month.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Budget at least/), { target: { value: "9000000" } });
    fireEvent.change(screen.getByLabelText(/Budget at most/), { target: { value: "5000000" } });
    fireEvent.click(save);
    expect(await screen.findByText("The lowest budget can’t be above the highest.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Budget at least/), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText(/Area of interest/), { target: { value: " Lahore " } });
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(save);
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/campaigns/new-1`));
    expect(bodies).toEqual([
      {
        name: "December push",
        audience_filter: "all",
        message_template: "",
        meta_template_name: "december_offer",
        meta_template_language: "en",
        meta_template_components: [{ type: "body", parameters: [{ type: "text", text: "DHA" }, { type: "text", text: "PKR 2 crore" }] }],
        messaging_tier: 1,
        budget_min: null,
        budget_max: 5000000,
        area_interest: "Lahore",
      },
    ]);
  });

  it("without approved templates it says how to get one and offers no form", async () => {
    server.use(
      http.get(apiUrl("/campaigns/templates/"), () => HttpResponse.json([])),
      http.get(apiUrl("/whatsapp/config/"), () => HttpResponse.json({ phone_number_id: "123", is_active: true, webhook_verified_at: "2026-12-01T00:00:00Z" })),
    );
    render(<NewCampaignPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("No approved templates yet")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save draft" })).not.toBeInTheDocument();
  });

  it("without a connected number it says to connect it first and links there (UX-AUD-078)", async () => {
    server.use(
      http.get(apiUrl("/campaigns/templates/"), () => HttpResponse.json([])),
      http.get(apiUrl("/whatsapp/config/"), () => HttpResponse.json({ phone_number_id: "", is_active: false, webhook_verified_at: null })),
    );
    render(<NewCampaignPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("Connect your WhatsApp number first")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Connect WhatsApp" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/settings/whatsapp`);
  });

  it("a refusal from the server is shown in our words", async () => {
    server.use(
      http.get(apiUrl("/campaigns/templates/"), () => HttpResponse.json([HELLO])),
      http.post(apiUrl("/campaigns/"), () => apiError(403, "campaigns.forbidden", "Only organization owners and admins can manage campaigns.")),
    );
    render(<NewCampaignPage orgId={TEST_ORG_ID} />);
    fireEvent.change(await screen.findByLabelText(/Campaign name/), { target: { value: "Hi" } });
    fireEvent.click(screen.getByRole("combobox", { name: /Template/ }));
    fireEvent.click(await screen.findByRole("option", { name: "hello" }));
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    expect(await screen.findByText("Only owners and admins of this organization can manage campaigns.")).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });
});

describe("SCR-ORG-098 Campaign detail", () => {
  it("send now: confirmed first; without the organization's own number it explains and links to WhatsApp settings", async () => {
    let sends = 0;
    server.use(
      http.get(apiUrl("/campaigns/c1/"), () => HttpResponse.json(campaign())),
      http.post(apiUrl("/campaigns/c1/send/"), () => (++sends, apiError(409, "whatsapp.not_configured", "Connect your WhatsApp number first."))),
    );
    const { container } = render(<CampaignDetailPage orgId={TEST_ORG_ID} id="c1" />);
    expect(await screen.findByRole("heading", { name: "December push" })).toBeInTheDocument();
    expect(screen.getByText("Warm leads · interested in “Lahore”")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: "Send now" }));
    const dialog = await screen.findByRole("dialog", { name: "Send this campaign now?" });
    expect(sends).toBe(0);
    fireEvent.click(within(dialog).getByRole("button", { name: "Send now" }));
    expect(await screen.findByText(/none is connected yet/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Connect your WhatsApp number" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/settings/whatsapp`);
    expect(sends).toBe(1);
  });

  it("schedule: the chosen wall-clock time goes out as an instant", async () => {
    const bodies: unknown[] = [];
    server.use(
      http.get(apiUrl("/campaigns/c1/"), () => HttpResponse.json(campaign())),
      http.post(apiUrl("/campaigns/c1/schedule/"), async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(campaign({ status: "scheduled", scheduled_at: "2099-01-02T03:04:00Z" }));
      }),
    );
    render(<CampaignDetailPage orgId={TEST_ORG_ID} id="c1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Schedule" }));
    const dialog = await screen.findByRole("dialog", { name: "Schedule campaign" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Schedule" }));
    expect(await within(dialog).findByText("Choose a date and time.")).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Send at/), { target: { value: "2099-01-02T08:04" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Schedule" }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    const at = (bodies[0] as { scheduled_at: string }).scheduled_at;
    expect(new Date(at).toISOString()).toBe(at);
    expect(new Date(at).getTime()).toBeGreaterThan(Date.now());
  });

  it("delete a draft: confirmed, then back to the list", async () => {
    let deleted = false;
    server.use(
      http.get(apiUrl("/campaigns/c1/"), () => HttpResponse.json(campaign())),
      http.delete(apiUrl("/campaigns/c1/"), () => ((deleted = true), new HttpResponse(null, { status: 204 }))),
    );
    render(<CampaignDetailPage orgId={TEST_ORG_ID} id="c1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete this campaign?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/campaigns`));
    expect(deleted).toBe(true);
  });

  it("a scheduled campaign can be cancelled, not edited; a sent one has no actions and shows delivery", async () => {
    server.use(http.get(apiUrl("/campaigns/c1/"), () => HttpResponse.json(campaign({ status: "scheduled", scheduled_at: "2099-01-02T03:04:00Z" }))));
    const { unmount } = render(<CampaignDetailPage orgId={TEST_ORG_ID} id="c1" />);
    expect(await screen.findByRole("button", { name: "Cancel schedule" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
    unmount();

    server.use(
      http.get(apiUrl("/campaigns/c1/"), () => HttpResponse.json(campaign({ status: "sent", recipient_count: 40, sent_count: 38, failed_count: 2, sent_at: "2026-12-02T10:00:00Z" }))),
      http.get(apiUrl("/campaigns/c1/progress/"), () => HttpResponse.json({ total: 40, sent: 38, failed: 2, pending: 0, pct_complete: 100 })),
    );
    render(<CampaignDetailPage orgId={TEST_ORG_ID} id="c1" />);
    const bar = await screen.findByRole("progressbar", { name: "Delivery" });
    expect(bar).toHaveAttribute("aria-valuenow", "100");
    expect(screen.queryByRole("button", { name: "Send now" })).not.toBeInTheDocument();
    expect(screen.getByText("Not sent").nextSibling).toHaveTextContent("2");
  });

  it("edit a draft: the form opens with its template and values", async () => {
    const bodies: unknown[] = [];
    server.use(
      http.get(apiUrl("/campaigns/c1/"), () => HttpResponse.json(campaign())),
      http.get(apiUrl("/campaigns/templates/"), () => HttpResponse.json([OFFER])),
      http.patch(apiUrl("/campaigns/c1/"), async ({ request }) => (bodies.push(await request.json()), HttpResponse.json(campaign()))),
    );
    render(<CampaignDetailPage orgId={TEST_ORG_ID} id="c1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    expect(await screen.findByDisplayValue("PKR 2 crore")).toBeInTheDocument();
    expect(screen.getByText("Hi! DHA homes from PKR 2 crore this month.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ audience_filter: "warm", area_interest: "Lahore", meta_template_name: "december_offer" });
  });
});
