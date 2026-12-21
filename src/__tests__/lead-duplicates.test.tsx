/**
 * FE-CRM-018 Duplicate leads (SCR-ORG-014) against `pakpropai@fe48c25`: `leads/duplicates/`, `leads/merge/` (FBG-161),
 * and backend session 53: a merge moves everything (FBG-162).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { DuplicatesPage } from "@/features/leads";
import { setActiveOrganization } from "@/lib/api";
import type { OrgRole } from "@/lib/session/types";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
  setActiveOrganization(TEST_ORG_ID); // as the workspace guard does
});
afterAll(() => setActiveOrganization(null));

const PHONE = "+923005550115";
const row = (id: string, created_at: string, extra = {}) => ({ id, phone: PHONE, status: "warm", intent: "buy", created_at, organization_id: TEST_ORG_ID, ...extra });
const group = (n = 2, phone = PHONE) => ({
  normalized_phone: phone,
  leads: ["a", "b", "c"].slice(0, n).map((id, i) => row(`${id}`, `2026-1${i}-01T09:00:00Z`, { phone, status: i ? "new" : "warm" })),
});
const lead = (id: string) => ({
  id, phone: PHONE, name: id === "a" ? "Sana Malik" : "Sana M.", intent: "buy", intent_score: 72, status: "warm", stage: { id: "s1", key: "new", name: "New enquiry", kind: "open" },
  notes: "", assigned_agent_id: null, assigned_agent_name: null, last_contacted_at: null, created_at: "2026-10-01T09:00:00Z", contact_withheld: false, organization: TEST_ORG_ID,
});

function mockApi({ groups = [group()], withdrawn = 0 } = {}) {
  const merged: unknown[] = [];
  const orgs: Array<string | null> = [];
  let current = groups;
  server.use(
    http.get(apiUrl("/leads/duplicates/"), ({ request }) => {
      orgs.push(request.headers.get("x-organization-id"));
      return HttpResponse.json({ count: current.length, results: current });
    }),
    http.get(apiUrl("/leads/:id/"), ({ params }) => HttpResponse.json(lead(String(params.id)))),
    http.post(apiUrl("/leads/merge/"), async ({ request }) => {
      merged.push(await request.json());
      current = [];
      return HttpResponse.json({ detail: "ok", primary_id: "a", messages_transferred: 3, transferred: { messages: 3, offers: withdrawn, offers_withdrawn: withdrawn } });
    }),
  );
  return { merged, orgs };
}

const open = (role: OrgRole = "owner") =>
  renderWithProviders(
    <ToastProvider>
      <DuplicatesPage orgId={TEST_ORG_ID} />
    </ToastProvider>,
    { session: makeSession({ role }), orgId: TEST_ORG_ID },
  );
async function openMerge() {
  fireEvent.click(await screen.findByRole("button", { name: /^Merge leads of/ }));
  return screen.findByRole("dialog", { name: /^Merge leads of/ });
}
const confirmIn = (d: HTMLElement) => within(d).getByRole("button", { name: "Merge and delete" });

describe("FE-CRM-018 duplicates", () => {
  it.each(["owner", "org_admin", "team_manager", "crm_operator"] as OrgRole[])("%s sees this organization's duplicates", async (role) => {
    const { orgs } = mockApi();
    const { container } = open(role);
    expect(await screen.findByText("1 person")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Open lead 2 of/ })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/leads/b`);
    expect(orgs).toEqual([TEST_ORG_ID]);
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(["sales_manager", "agent", "viewer"] as OrgRole[])("%s is refused without a request", async (role) => {
    const { orgs } = mockApi();
    open(role);
    expect(screen.getByRole("heading", { level: 1, name: "You can't merge leads" })).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 50));
    expect(orgs).toEqual([]);
  });

  it("merges the newer lead into the older and refreshes the list", async () => {
    const { merged } = mockApi();
    open();
    const dialog = await openMerge();
    expect(await within(dialog).findByText("Sana Malik")).toBeInTheDocument();
    expect(within(dialog).getByText(/^Everything on the other lead moves/)).toBeInTheDocument();
    await waitFor(() => expect(confirmIn(dialog)).toBeEnabled());
    expect(await axe(dialog)).toHaveNoViolations();
    fireEvent.click(confirmIn(dialog));
    expect(await screen.findByText("Leads merged · 3 messages moved")).toBeInTheDocument();
    expect(screen.queryByText(/withdrawn:/)).not.toBeInTheDocument();
    expect(merged).toEqual([{ primary_id: "a", secondary_id: "b" }]);
    expect(await screen.findByText("No duplicates")).toBeInTheDocument();
  });

  it("says when an accepted offer was withdrawn by the merge", async () => {
    mockApi({ withdrawn: 1 });
    open();
    const dialog = await openMerge();
    await waitFor(() => expect(confirmIn(dialog)).toBeEnabled());
    fireEvent.click(confirmIn(dialog));
    expect(await screen.findByText(/^1 accepted offer was withdrawn/)).toBeInTheDocument();
  });

  it("choosing the other lead to keep swaps the sides", async () => {
    const { merged } = mockApi();
    open();
    const dialog = await openMerge();
    fireEvent.click(within(dialog).getByRole("combobox", { name: "Keep" }));
    fireEvent.click((await screen.findAllByRole("option", { name: /^Lead 2/ }))[0]!);
    await waitFor(() => expect(confirmIn(dialog)).toBeEnabled());
    fireEvent.click(confirmIn(dialog));
    await waitFor(() => expect(merged).toEqual([{ primary_id: "b", secondary_id: "a" }]));
  });

  it("can't merge a lead that can't be read", async () => {
    mockApi();
    server.use(http.get(apiUrl("/leads/b/"), () => apiError(500, "server_error", "Boom")));
    open();
    const dialog = await openMerge();
    expect(await within(dialog).findByRole("button", { name: /try again/i })).toBeInTheDocument();
    expect(confirmIn(dialog)).toBeDisabled();
  });

  it.each([
    [404, "not_found", /no longer exists/],
    [403, "permission_denied", /You can't merge leads in this organization/],
  ] as const)("a merge refused with %s stays open with the reason", async (status, code, text) => {
    mockApi();
    server.use(http.post(apiUrl("/leads/merge/"), () => apiError(status, code, "No")));
    open();
    const dialog = await openMerge();
    await waitFor(() => expect(confirmIn(dialog)).toBeEnabled());
    fireEvent.click(confirmIn(dialog));
    expect(await within(dialog).findByText(text)).toBeInTheDocument();
  });

  it("shows twenty people at a time", async () => {
    mockApi({ groups: Array.from({ length: 23 }, (_, i) => group(2, `+9230055501${String(i).padStart(2, "0")}`)) });
    open();
    expect(await screen.findByText("23 people")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Merge leads of/ })).toHaveLength(20);
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(screen.getAllByRole("button", { name: /^Merge leads of/ })).toHaveLength(23);
  });

  it("empty and error states", async () => {
    mockApi({ groups: [] });
    const first = open();
    expect(await screen.findByText("No duplicates")).toBeInTheDocument();
    first.unmount();
    server.use(http.get(apiUrl("/leads/duplicates/"), () => apiError(500, "server_error", "Boom")));
    open();
    expect(await screen.findByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});
