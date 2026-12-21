/**
 * FE-ADMIN-020 platform leads lookup (SCR-ADM-018) against pakpropai@fdd14d2: `leads/` (admins read every lead),
 * `leads/duplicates/`, `leads/{id}/` and `leads/merge/` (any admin in the backend; super/ops in the console, same
 * organization only — FBG-134). No message content is shown.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { DuplicateLeadsPage, LeadsAdminPage } from "@/features/admin";
import { leadsQuery, mergeCheck, readLeadFilters, type Lead } from "@/features/admin/leads-api";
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
  usePathname: () => "/admin/leads",
  useSearchParams: () => mockSearch,
}));
beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = new URLSearchParams();
});

const ops = makeSession({ account: "admin", platformRole: "ops_admin" });
const support = makeSession({ account: "admin", platformRole: "support_admin" });
const ORG_A = "11111111-1111-4111-8111-111111111111";
const ORG_B = "22222222-2222-4222-8222-222222222222";

const lead = (id: string, extra: Partial<Lead> = {}) =>
  ({
    id, phone: "+923005550115", name: "Sana Malik", intent: "buy", intent_score: 72, location_interest: "DHA Lahore",
    budget_min: 20_000_000, budget_max: 30_000_000, budget_currency: "PKR", status: "warm", stage: { id: "s1", key: "new", name: "New enquiry", kind: "open" },
    stage_changed_at: null, priority: 1, routing_state: "agent_assigned", notes: "Private team note", source: "whatsapp", intent_signals: {},
    score_factors: {}, organization: ORG_A, assigned_agent_id: 9, assigned_agent_name: "Ali Agent", last_contacted_at: null,
    created_at: "2026-12-01T09:00:00Z", wa_session_id: null, contact_withheld: false, last_activity_at: "2026-12-08T09:00:00Z",
    last_message_preview: "Is the DHA house still available?", needs_reply: true, organization_id: ORG_A, permissions: null, conversation: null,
    ...extra,
  }) as unknown as Lead;

describe("filters", () => {
  it("reads the address and builds the backend's params; unknown values are dropped", () => {
    const f = readLeadFilters(new URLSearchParams("q=%20sana%20%20m&status=warm&intent=rent&source=web&routing=ai_queue&unassigned=1&ordering=-score&page=2"));
    expect(f).toEqual({ q: "sana m", status: "warm", intent: "rent", source: "web", routing: "ai_queue", unassigned: true, ordering: "-score", page: 2 });
    expect(leadsQuery(f)).toEqual({ page: 2, ordering: "-score", q: "sana m", status: "warm", intent: "rent", source: "web", routing_state: "ai_queue", assigned_agent: "none" });
    const bad = readLeadFilters(new URLSearchParams("status=hot&ordering=name&page=-3"));
    expect(bad).toMatchObject({ status: "", ordering: "-created_at", page: 1 });
  });

  it("allows a merge only within one organization", () => {
    expect(mergeCheck(undefined, lead("b"))).toBe("loading");
    expect(mergeCheck(lead("a"), lead("b"))).toBe("ok");
    expect(mergeCheck(lead("a", { organization: null }), lead("b", { organization: null }))).toBe("ok");
    expect(mergeCheck(lead("a"), lead("b", { organization: ORG_B }))).toBe("otherOrg");
    expect(mergeCheck({ organization_id: ORG_A }, { organization_id: ORG_B })).toBe("otherOrg");
    expect(mergeCheck({ organization_id: null }, { organization_id: null })).toBe("ok");
    expect(mergeCheck({ organization_id: undefined } as { organization_id?: string | null }, { organization_id: ORG_A })).toBe("loading");
  });
});

describe("leads lookup", () => {
  it("lists leads without message content; opens a lead's facts; no axe violations", async () => {
    const asked: string[] = [];
    server.use(
      http.get(apiUrl("/leads/"), ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json({
          count: 2, next: null, previous: null,
          results: [lead("a"), lead("b", { name: null, phone: null, contact_withheld: true, organization: null, routing_state: "ai_queue", assigned_agent_id: null as unknown as number, assigned_agent_name: null })],
        });
      }),
    );
    const view = renderWithProviders(<LeadsAdminPage />, { session: ops });
    expect(await screen.findByRole("heading", { level: 1, name: "Leads" })).toBeInTheDocument();
    expect(await screen.findByText("2 leads")).toBeInTheDocument();
    expect(asked[0]).toBe("?page=1&ordering=-created_at");
    expect(screen.getAllByText("Stopped sharing their number").length).toBeGreaterThan(0);
    expect(screen.getAllByText("No organization (AI queue)").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: `Open organization ${ORG_A}` })[0]).toHaveAttribute("href", `/admin/organizations/${ORG_A}`);
    expect(screen.getAllByRole("link", { name: "Ali Agent" })[0]).toHaveAttribute("href", "/admin/agents/9");
    expect(screen.getByRole("link", { name: "Possible duplicates" })).toHaveAttribute("href", "/admin/leads/duplicates");
    expect(screen.queryByText(/still available/)).not.toBeInTheDocument();
    expect(screen.queryByText("Private team note")).not.toBeInTheDocument();
    expect(await axe(view.container)).toHaveNoViolations();

    fireEvent.click(screen.getAllByRole("button", { name: "Details of Sana Malik" })[0]!);
    const dialog = await screen.findByRole("dialog", { name: "Sana Malik" });
    expect(within(dialog).getByText("New enquiry")).toBeInTheDocument();
    expect(within(dialog).getByText("DHA Lahore")).toBeInTheDocument();
    expect(within(dialog).getByText(/PKR/)).toBeInTheDocument();
    expect(within(dialog).queryByText(/still available/)).not.toBeInTheDocument();
    expect(within(dialog).queryByText("Private team note")).not.toBeInTheDocument();
  });

  it("billing admins see the agent's name without a link (no admin.users.read)", async () => {
    server.use(http.get(apiUrl("/leads/"), () => HttpResponse.json({ count: 1, next: null, previous: null, results: [lead("a")] })));
    renderWithProviders(<LeadsAdminPage />, { session: makeSession({ account: "admin", platformRole: "billing_admin" }) });
    expect((await screen.findAllByText("Ali Agent"))[0]!.closest("a")).toBeNull();
  });

  it("filters from the address go to the backend; the search form and selects update the address", async () => {
    mockSearch = new URLSearchParams("routing=ai_queue&unassigned=1");
    const asked: string[] = [];
    server.use(
      http.get(apiUrl("/leads/"), ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json({ count: 0, next: null, previous: null, results: [] });
      }),
    );
    renderWithProviders(<LeadsAdminPage />, { session: ops });
    expect(await screen.findByText("No leads match these filters")).toBeInTheDocument();
    expect(asked[0]).toBe("?page=1&ordering=-created_at&routing_state=ai_queue&assigned_agent=none");
    fireEvent.change(screen.getByRole("searchbox", { name: /^Name or phone/ }), { target: { value: " 0300 " } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/admin/leads?routing=ai_queue&unassigned=1&q=0300");
    fireEvent.click(screen.getByRole("combobox", { name: "Status" }));
    fireEvent.click(await screen.findByRole("option", { name: "Qualified" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/admin/leads?routing=ai_queue&unassigned=1&status=qualified");
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/admin/leads");
  });

  it("empty and error states", async () => {
    server.use(http.get(apiUrl("/leads/"), () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] })));
    const first = renderWithProviders(<LeadsAdminPage />, { session: ops });
    expect(await screen.findByText("No leads yet")).toBeInTheDocument();
    first.unmount();
    server.use(http.get(apiUrl("/leads/"), () => apiError(500, "server.error", "Something broke.")));
    renderWithProviders(<LeadsAdminPage />, { session: ops });
    expect(await screen.findByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});

describe("duplicates and merge", () => {
  const groups = {
    count: 1,
    results: [{ normalized_phone: "03005550115", leads: [
      { id: "a", phone: "+923005550115", status: "warm", intent: "buy", created_at: "2026-11-01T09:00:00Z", organization_id: ORG_A },
      { id: "b", phone: "+923005550115", status: "new", intent: "buy", created_at: "2026-12-01T09:00:00Z", organization_id: ORG_A },
    ] }],
  };

  /** `rowsHaveOrg: false` = a backend without FBG-134's `organization_id`: the console reads both leads. */
  function mockDuplicates(orgOfB = ORG_A, rowsHaveOrg = true) {
    const merged: unknown[] = [];
    const answer = {
      ...groups,
      results: groups.results.map((g) => ({
        ...g,
        leads: g.leads.map((l) => (rowsHaveOrg ? { ...l, organization_id: l.id === "b" ? orgOfB : ORG_A } : { ...l, organization_id: undefined })),
      })),
    };
    server.use(
      http.get(apiUrl("/leads/duplicates/"), () => HttpResponse.json(answer)),
      http.get(apiUrl("/leads/:id/"), ({ params }) => HttpResponse.json(lead(String(params.id), String(params.id) === "b" ? { organization: orgOfB, name: "Sana M." } : {}))),
      http.post(apiUrl("/leads/merge/"), async ({ request }) => {
        merged.push(await request.json());
        return HttpResponse.json({ detail: "Lead +923005550115 merged into +923005550115.", primary_id: "a", messages_transferred: 3 });
      }),
    );
    return merged;
  }

  it("an ops admin merges two leads of one organization after seeing both; no axe violations", async () => {
    const merged = mockDuplicates();
    const view = renderWithProviders(<ToastProvider><DuplicateLeadsPage /></ToastProvider>, { session: ops });
    expect(await screen.findByRole("heading", { level: 2, name: /\+923005550115/ })).toBeInTheDocument();
    expect(screen.getByText("Merging can't be undone")).toBeInTheDocument();
    expect(await axe(view.container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("button", { name: "Merge leads of +923005550115" }));
    const dialog = await screen.findByRole("dialog", { name: "Merge two leads" });
    expect(await within(dialog).findAllByRole("link", { name: `Open organization ${ORG_A}` })).toHaveLength(2);
    const confirm = within(dialog).getByRole("button", { name: "Merge and delete" });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);
    expect(await screen.findByText("Leads merged · 3 messages moved")).toBeInTheDocument();
    expect(merged).toEqual([{ primary_id: "a", secondary_id: "b" }]);
  });

  it("refuses leads of different organizations and the same lead twice", async () => {
    const merged = mockDuplicates(ORG_B);
    renderWithProviders(<DuplicateLeadsPage />, { session: ops });
    fireEvent.click(await screen.findByRole("button", { name: "Merge leads of +923005550115" }));
    const dialog = await screen.findByRole("dialog", { name: "Merge two leads" });
    expect(await within(dialog).findByText("Different organizations")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Merge and delete" })).toBeDisabled();

    fireEvent.click(within(dialog).getByRole("combobox", { name: /^Merge into it and delete/ }));
    fireEvent.click((await screen.findAllByRole("option", { name: /^Lead 1/ }))[0]!);
    expect(await within(dialog).findByText("Choose two different leads")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Merge and delete" })).toBeDisabled();
    expect(merged).toHaveLength(0);
  });

  it("without organization_id in the rows (older backend) the organizations come from reading both leads", async () => {
    const merged = mockDuplicates(ORG_B, false);
    renderWithProviders(<DuplicateLeadsPage />, { session: ops });
    fireEvent.click(await screen.findByRole("button", { name: "Merge leads of +923005550115" }));
    const dialog = await screen.findByRole("dialog", { name: "Merge two leads" });
    expect(await within(dialog).findByText("Different organizations")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Merge and delete" })).toBeDisabled();
    expect(merged).toHaveLength(0);
  });

  it("the backend's 409 for different organizations is explained", async () => {
    mockDuplicates();
    server.use(http.post(apiUrl("/leads/merge/"), () => apiError(409, "lead.merge_other_org", "These leads belong to different organizations and cannot be merged.")));
    renderWithProviders(<DuplicateLeadsPage />, { session: ops });
    fireEvent.click(await screen.findByRole("button", { name: "Merge leads of +923005550115" }));
    const dialog = await screen.findByRole("dialog", { name: "Merge two leads" });
    const confirm = within(dialog).getByRole("button", { name: "Merge and delete" });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);
    expect(await within(dialog).findByText(/belong to different organizations\. Merging would/)).toBeInTheDocument();
  });

  it("a merge refused by the backend stays open with the reason", async () => {
    mockDuplicates();
    server.use(http.post(apiUrl("/leads/merge/"), () => HttpResponse.json({ detail: "One or both leads not found." }, { status: 404 })));
    renderWithProviders(<DuplicateLeadsPage />, { session: ops });
    fireEvent.click(await screen.findByRole("button", { name: "Merge leads of +923005550115" }));
    const dialog = await screen.findByRole("dialog", { name: "Merge two leads" });
    const confirm = within(dialog).getByRole("button", { name: "Merge and delete" });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);
    expect(await within(dialog).findByText(/no longer exists/)).toBeInTheDocument();
  });

  it("a support admin looks up duplicates without merging; details open by id", async () => {
    mockDuplicates();
    renderWithProviders(<DuplicateLeadsPage />, { session: support });
    expect(await screen.findByText("View only")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Merge leads/ })).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Details of lead 2 of +923005550115" }));
    expect(await screen.findByRole("dialog", { name: "Sana M." })).toBeInTheDocument();
  });

  it("empty and error states", async () => {
    server.use(http.get(apiUrl("/leads/duplicates/"), () => HttpResponse.json({ count: 0, results: [] })));
    const first = renderWithProviders(<DuplicateLeadsPage />, { session: ops });
    expect(await screen.findByText("No duplicates")).toBeInTheDocument();
    first.unmount();
    server.use(http.get(apiUrl("/leads/duplicates/"), () => apiError(500, "server.error", "Something broke.")));
    renderWithProviders(<DuplicateLeadsPage />, { session: ops });
    expect(await screen.findByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});
