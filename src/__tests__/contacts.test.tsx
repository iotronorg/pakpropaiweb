/** FE-CRM-015/016 Contacts against backend shapes (pakpropai@6b40a04 apps/leads/contact_views.py). */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { ContactPage, ContactsPage } from "@/features/contacts";
import type { Contact, ContactRow } from "@/features/contacts/api";
import type { OrgRole } from "@/lib/session/types";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

let mockSearch = "";
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => "/w/org/contacts",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

setupMswServer();
beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});
beforeEach(() => {
  mockSearch = "";
  mockReplace.mockReset();
});

const row = (id: string, extra: Partial<ContactRow> = {}): ContactRow => ({
  id, name: "Ali Khan", phone: "+923001112222", contact_withheld: false, tags: [], leads: 2, open_leads: 1,
  last_lead_at: "2026-12-01T09:00:00Z", last_contacted_at: null, ...extra,
});
const contact = (extra: Partial<Contact> = {}): Contact => ({
  id: "u1", name: "Ali (DHA buyer)", account_name: "Ali Khan", phone: "+923001112222", contact_withheld: false, tags: ["VIP"], whatsapp: true,
  leads: [
    { id: "L1", intent: "buy", status: "warm", stage: { id: "s1", key: "new", name: "New", kind: "open" }, routing_state: "assigned", score: 70,
      location_interest: "DHA Phase 5", budget_min: 10000000, budget_max: null, budget_currency: "PKR", source: "whatsapp",
      assigned_agent_id: 7, assigned_agent_name: "Sara Agent", last_contacted_at: null, created_at: "2026-12-01T09:00:00Z" },
    { id: "L2", intent: "unknown", status: "new", stage: null, routing_state: null, score: null, location_interest: "", budget_min: null, budget_max: null,
      budget_currency: null, source: null, assigned_agent_id: null, assigned_agent_name: null, last_contacted_at: null, created_at: "2026-11-01T09:00:00Z" },
  ],
  ...extra,
});

function list(rows: ContactRow[], count = rows.length) {
  const calls: string[] = [];
  server.use(
    http.get(apiUrl("/leads/contacts/"), ({ request }) => {
      calls.push(new URL(request.url).searchParams.toString());
      return HttpResponse.json({ organization: TEST_ORG_ID, count, results: rows });
    }),
  );
  return calls;
}
const opts = (role: OrgRole) => ({ session: makeSession({ role, account: role === "agent" ? "agent" : "developer" }), orgId: TEST_ORG_ID });
const openList = (role: OrgRole = "owner") => renderWithProviders(<ContactsPage orgId={TEST_ORG_ID} />, opts(role));
const openOne = (role: OrgRole = "owner") =>
  renderWithProviders(<ToastProvider><ContactPage orgId={TEST_ORG_ID} userId="u1" /></ToastProvider>, opts(role));

describe("contacts list", () => {
  it("shows each person once, without a withheld phone, and is accessible", async () => {
    list([row("u1", { tags: ["VIP", "DHA", "cash", "investor"] }), row("u2", { name: null, phone: null, contact_withheld: true, leads: 1, open_leads: 0 })]);
    const { container } = openList();
    const link = (await screen.findAllByRole("link", { name: "Ali Khan" }))[0]!;
    expect(link).toHaveAttribute("href", `/w/${TEST_ORG_ID}/contacts/u1`);
    expect(screen.getAllByText("2 leads, 1 open").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Unnamed contact").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Phone not shared").length).toBeGreaterThan(0);
    expect(screen.getAllByText("+1").length).toBeGreaterThan(0);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("shows each person's last message when the backend sends it (s51, FBG-155)", async () => {
    list([row("u1", { last_message_at: new Date(Date.now() - 2 * 3600_000).toISOString() } as Partial<ContactRow>)]);
    openList();
    await screen.findAllByRole("link", { name: "Ali Khan" });
    expect(screen.getByRole("columnheader", { name: "Last message" })).toBeInTheDocument();
  });

  it("offers the tags in use to choose from (s51, FBG-155)", async () => {
    list([row("u1")]);
    server.use(http.get(apiUrl("/leads/contacts/tags/"), () => HttpResponse.json([{ tag: "investor", contacts: 3 }, { tag: "vip", contacts: 1 }])));
    openList();
    const pick = await screen.findByRole("combobox", { name: "Show a tag" });
    fireEvent.click(pick);
    fireEvent.click(await screen.findByRole("option", { name: "investor (3)" }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(expect.stringContaining("tag=investor"), expect.anything()));
  });

  it("asks for the search, tag and page in the address", async () => {
    mockSearch = "q=ali&tag=VIP&page=2";
    const calls = list([row("u1")], 60);
    openList();
    await screen.findAllByRole("link", { name: "Ali Khan" });
    expect(calls).toEqual(["search=ali&tag=VIP&limit=25&offset=25"]);
    expect(screen.getByText("26–50 of 60")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/contacts?q=ali&tag=VIP&page=3", { scroll: false });
    fireEvent.click(screen.getByRole("button", { name: "Stop showing only “VIP”" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/contacts?q=ali", { scroll: false });
  });

  it("searches after a pause and filters by a tag", async () => {
    list([row("u1", { tags: ["VIP"] })]);
    openList();
    fireEvent.click((await screen.findAllByRole("button", { name: "Show everyone tagged “VIP”" }))[0]!);
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/contacts?tag=VIP", { scroll: false });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: " 3001 " } });
    await waitFor(() => expect(mockReplace).toHaveBeenLastCalledWith("/w/org/contacts?q=3001", { scroll: false }));
  });

  it("goes to the last page when there are fewer people than the address says", async () => {
    mockSearch = "page=9";
    list([], 30);
    openList();
    await waitFor(() => expect(mockReplace).toHaveBeenLastCalledWith("/w/org/contacts?page=2", { scroll: false }));
  });

  it("says nobody matches, nobody yet, and that it failed", async () => {
    list([]);
    const first = openList("agent");
    expect(await screen.findByText("No contacts yet")).toBeInTheDocument();
    expect(screen.getByText(/assigned to you/)).toBeInTheDocument();
    first.unmount();
    mockSearch = "q=zzz";
    const second = openList();
    fireEvent.click(await screen.findByRole("button", { name: "Show everyone" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/contacts", { scroll: false });
    second.unmount();
    server.use(http.get(apiUrl("/leads/contacts/"), () => apiError(500, "error", "Broken")));
    openList();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  it("is refused to viewers", () => {
    openList("viewer");
    expect(screen.getByRole("heading", { level: 1, name: "You can't see contacts" })).toBeInTheDocument();
  });
});

describe("one contact", () => {
  const serve = (c = contact()) => server.use(http.get(apiUrl("/leads/contacts/u1/"), () => HttpResponse.json(c)));

  it("shows who they are and their leads", async () => {
    serve();
    const { container } = openOne();
    expect(await screen.findByRole("heading", { level: 1, name: "Ali (DHA buyer)" })).toBeInTheDocument();
    expect(screen.getByText(/Calls themselves/)).toHaveTextContent("Ali Khan");
    expect(screen.getByRole("link", { name: "Buy · DHA Phase 5" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/leads/L1`);
    expect(screen.getByRole("link", { name: "Lead" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/leads/L2`);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("reads the messages only on their tab", async () => {
    mockSearch = "tab=messages";
    serve();
    server.use(http.get(apiUrl("/leads/contacts/u1/messages/"), () =>
      HttpResponse.json({ results: [{ id: "m1", channel: "whatsapp", direction: "inbound", author: "person", sender_name: null, msg_type: "text", body: "Salam", has_media: false, lead_id: null, created_at: "2026-12-01T09:00:00Z" }], next: null })));
    openOne();
    expect(await screen.findByText("Salam")).toBeInTheDocument();
  });

  it("staff change the name and tags; only what changed is sent", async () => {
    serve();
    const sent: unknown[] = [];
    server.use(http.patch(apiUrl("/leads/contacts/u1/"), async ({ request }) => {
      sent.push(await request.json());
      return HttpResponse.json(contact({ name: "Ali Khan", tags: ["cash buyer"] }));
    }));
    openOne();
    fireEvent.click(await screen.findByRole("button", { name: "Edit name and tags" }));
    const dialog = await screen.findByRole("dialog");
    const name = within(dialog).getByLabelText("Name in your organization");
    expect(name).toHaveValue("Ali (DHA buyer)");
    fireEvent.change(name, { target: { value: "" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove tag “VIP”" }));
    const tag = within(dialog).getByLabelText("New tag");
    fireEvent.change(tag, { target: { value: " cash   buyer " } });
    fireEvent.keyDown(tag, { key: "Enter" });
    expect(within(dialog).getByRole("button", { name: "Remove tag “cash buyer”" })).toBeInTheDocument();
    // The same tag in other letters isn't added twice.
    fireEvent.change(tag, { target: { value: "CASH buyer" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(sent).toEqual([{ name: "", tags: ["cash buyer"] }]));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("heading", { level: 1, name: "Ali Khan" })).toBeInTheDocument();
  });

  it("stops at 20 tags, and keeps the dialog open when saving fails", async () => {
    serve(contact({ tags: Array.from({ length: 20 }, (_, i) => `t${i}`) }));
    server.use(http.patch(apiUrl("/leads/contacts/u1/"), () => apiError(403, "permission_denied", "Only the organization's staff name and tag contacts.")));
    openOne();
    fireEvent.click(await screen.findByRole("button", { name: "Edit name and tags" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("New tag"), { target: { value: "one more" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByText(/20 tags at most/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove tag “t0”" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await within(dialog).findByRole("alert")).toBeInTheDocument();
  });

  it("agents can't edit; someone else's contact isn't found", async () => {
    serve();
    const first = openOne("agent");
    await screen.findByRole("heading", { level: 1, name: "Ali (DHA buyer)" });
    expect(screen.queryByRole("button", { name: "Edit name and tags" })).not.toBeInTheDocument();
    first.unmount();
    server.use(http.get(apiUrl("/leads/contacts/u1/"), () => apiError(404, "not_found", "Contact not found.")));
    openOne("agent");
    expect(await screen.findByRole("heading", { level: 1, name: "Contact not found" })).toBeInTheDocument();
  });
});
