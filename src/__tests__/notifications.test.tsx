/**
 * FE-CRM-007 notifications in /w against pakpropai@b25ddb2 apps/notifications/views.py
 * (GET notifications/?limit&offset&unread, POST notifications/mark-read/ {ids?}); FBG-007
 * `path`/`organization_id` → /w links (links.ts).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { NotificationBell, NotificationsPage, type Notification } from "@/features/notifications";
import { notificationHref } from "@/features/notifications/links";
import { renderWithProviders } from "@/test/render";
import { apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
  usePathname: () => `/w/${TEST_ORG_ID}/notifications`,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

setupMswServer();

const n = (id: string, created_at: string, is_read = false, extra: Partial<Notification> = {}): Notification => ({
  id, title: `Title ${id}`, message: `Message ${id}`, channel: "whatsapp", status: "sent", is_read, created_at, sent_at: null, ...extra,
});

function mockApi(rows: Notification[]) {
  let data = rows.map((r) => ({ ...r }));
  const calls: Array<{ path: string; query?: string; body?: unknown }> = [];
  server.use(
    http.get(apiUrl("/notifications/"), ({ request }) => {
      const u = new URL(request.url);
      calls.push({ path: "list", query: u.search });
      const limit = Number(u.searchParams.get("limit") ?? 50);
      const offset = Number(u.searchParams.get("offset") ?? 0);
      const list = u.searchParams.get("unread") === "true" ? data.filter((r) => !r.is_read) : data;
      return HttpResponse.json({ count: list.length, unread_count: data.filter((r) => !r.is_read).length, results: list.slice(offset, offset + limit) });
    }),
    http.post(apiUrl("/notifications/mark-read/"), async ({ request }) => {
      const body = (await request.json()) as { ids?: string[] };
      calls.push({ path: "mark", body });
      let marked = 0;
      data = data.map((r) => (!r.is_read && (!body.ids || body.ids.includes(r.id)) ? (marked++, { ...r, is_read: true }) : r));
      return HttpResponse.json({ marked_read: marked });
    }),
  );
  return calls;
}

const OTHER_ORG = "22222222-2222-4222-8222-222222222222";
const base = makeSession({ account: "developer", role: "owner" });
const session = {
  ...base,
  timeZone: "Asia/Karachi",
  memberships: [...base.memberships, { organization: { id: OTHER_ORG, name: "Beta Homes" }, role: "agent" as const, isPrimary: false }],
};
const render = (ui: React.ReactElement) => renderWithProviders(<ToastProvider>{ui}</ToastProvider>, { session, orgId: TEST_ORG_ID });

describe("Notifications page", () => {
  beforeEach(() => window.history.replaceState(null, "", "/"));

  it("groups by day, marks one and all read, rows without a target are not links; no axe violations", async () => {
    const calls = mockApi([
      n("a", "2026-12-02T09:00:00Z", false, { title: "New enquiry", message: "Omar asked about Corner house" }),
      n("b", "2026-12-02T05:00:00Z", true),
      n("c", "2026-11-30T10:00:00Z", false),
    ]);
    const view = render(<NotificationsPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("New enquiry")).toBeInTheDocument();
    const days = screen.getAllByRole("heading", { level: 2 });
    expect(days).toHaveLength(2);
    expect(days[0]).toHaveTextContent("Wednesday, 2 Dec 2026");
    expect(screen.getByRole("tab", { name: "Unread (2)" })).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(await axe(view.container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("button", { name: 'Mark "New enquiry" as read' }));
    await waitFor(() => expect(calls.find((c) => c.path === "mark")?.body).toEqual({ ids: ["a"] }));
    expect(await screen.findByRole("tab", { name: "Unread (1)" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mark all as read" }));
    expect(await screen.findByText("All notifications marked as read")).toBeInTheDocument();
    expect(calls.filter((c) => c.path === "mark").at(-1)?.body).toEqual({ organization: TEST_ORG_ID });
    await waitFor(() => expect(screen.getByRole("button", { name: "Mark all as read" })).toBeDisabled());
    expect(screen.queryByRole("button", { name: /^Mark ".*" as read$/ })).not.toBeInTheDocument();
  });

  it("unread tab asks the server for unread only; empty states", async () => {
    const calls = mockApi([n("a", "2026-12-02T09:00:00Z", true)]);
    window.history.replaceState(null, "", "/?tab=unread"); // the tab lives in the URL
    render(<NotificationsPage orgId={TEST_ORG_ID} />);
    expect(screen.getByRole("tab", { name: "Unread" })).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText("You're all caught up")).toBeInTheDocument();
    expect(calls.some((c) => c.query?.includes("unread=true"))).toBe(true);
    // UG-022: every request names the workspace.
    expect(calls.every((c) => c.query?.includes(`organization=${TEST_ORG_ID}`))).toBe(true);
  });

  it("loads older notifications page by page (limit/offset)", async () => {
    const rows = Array.from({ length: 35 }, (_, i) => n(`r${i}`, new Date(Date.UTC(2026, 11, 2, 12) - i * 60_000).toISOString(), true));
    const calls = mockApi(rows);
    render(<NotificationsPage orgId={TEST_ORG_ID} />);
    await screen.findByText("Title r0");
    expect(screen.queryByText("Title r34")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show older" }));
    expect(await screen.findByText("Title r34")).toBeInTheDocument();
    expect(calls.some((c) => c.query?.includes("offset=30"))).toBe(true);
    expect(screen.queryByRole("button", { name: "Show older" })).not.toBeInTheDocument();
  });

  it("shows the empty state", async () => {
    mockApi([]);
    render(<NotificationsPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("No notifications yet")).toBeInTheDocument();
  });

  it("switching workspace never shows the other one's notifications (UG-022)", async () => {
    const asked: Array<string | null> = [];
    server.use(
      http.get(apiUrl("/notifications/"), ({ request }) => {
        const org = new URL(request.url).searchParams.get("organization");
        asked.push(org);
        const results = [n(org!, "2026-12-02T09:00:00Z", false, { title: org === TEST_ORG_ID ? "In Alpha" : "In Beta" })];
        return HttpResponse.json({ count: 1, unread_count: 1, results });
      }),
    );
    const view = render(<NotificationsPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("In Alpha")).toBeInTheDocument();
    view.rerender(<ToastProvider><NotificationsPage orgId={OTHER_ORG} /></ToastProvider>);
    expect(await screen.findByText("In Beta")).toBeInTheDocument();
    expect(screen.queryByText("In Alpha")).not.toBeInTheDocument();
    expect(new Set(asked)).toEqual(new Set([TEST_ORG_ID, OTHER_ORG]));
  });
});

describe("notificationHref (FBG-007 path → /w)", () => {
  const orgs = [TEST_ORG_ID, OTHER_ORG];
  const href = (path: string | null, organization_id: string | null = null) => notificationHref({ path, organization_id }, TEST_ORG_ID, orgs);

  it("overdue moderation opens the queue only for people who moderate (UX-AUD-071)", () => {
    expect(href("/moderation")).toBeNull();
    expect(notificationHref({ path: "/moderation" }, TEST_ORG_ID, orgs, true)).toBe("/moderation");
    expect(href("/leads?agent=none", TEST_ORG_ID)).toBe(`/w/${TEST_ORG_ID}/leads?agent=none`); // team.member_left
    expect(href("/leads?agent=none", "someone-else")).toBeNull();
  });

  it("maps every path the backend emits", () => {
    expect(href("/leads/L1")).toBe(`/w/${TEST_ORG_ID}/leads/L1`);
    expect(href("/leads/L1/tasks")).toBe(`/w/${TEST_ORG_ID}/leads/L1?tab=tasks`);
    expect(href("/viewings/A1")).toBe(`/w/${TEST_ORG_ID}/calendar?open=A1`);
    expect(href("/viewings/A1/feedback")).toBe(`/w/${TEST_ORG_ID}/calendar?open=A1`);
    expect(href("/appointments/A1")).toBe(`/w/${TEST_ORG_ID}/calendar?open=A1`);
    expect(href("/threads/T1")).toBe(`/w/${TEST_ORG_ID}/inbox?thread=T1`);
    expect(href("/inbox/whatsapp/S1")).toBe(`/w/${TEST_ORG_ID}/inbox?wa=S1`);
    expect(href("/listings/P1")).toBe(`/w/${TEST_ORG_ID}/listings/P1`);
  });
  it("opens in the notification's organization when the person belongs to it", () => {
    expect(href("/leads/L1", OTHER_ORG)).toBe(`/w/${OTHER_ORG}/leads/L1`);
    expect(href("/leads/L1", "99999999-9999-4999-8999-999999999999")).toBeNull();
  });
  it("opens a report's Reports page in its organization (report.ready / report.failed, backend s51)", () => {
    expect(href(`/w/${OTHER_ORG}/reports`, OTHER_ORG)).toBe(`/w/${OTHER_ORG}/reports`);
    expect(href(`/w/${TEST_ORG_ID}/reports/`)).toBe(`/w/${TEST_ORG_ID}/reports`);
    expect(href("/w/99999999-9999-4999-8999-999999999999/reports")).toBeNull();
    expect(href(`/w/${TEST_ORG_ID}/reports/../settings`)).toBeNull();
  });
  it("opens Billing for a failed payment (backend s60)", () => {
    expect(href(`/w/${TEST_ORG_ID}/billing`, TEST_ORG_ID)).toBe(`/w/${TEST_ORG_ID}/billing`);
  });
  it("never follows paths without a /w screen or of unknown shape", () => {
    for (const p of [null, "", "/saved-searches/1", "/moderation", "https://evil.example/leads/1", "//evil.example", "/leads/../admin", "/leads/a%2Fb", "/leads/1?x=1"])
      expect(href(p)).toBeNull();
  });
});

describe("Notification links", () => {
  // jsdom can't navigate: stop the link's default action (React's onClick still runs).
  const stop = (e: Event) => e.preventDefault();
  beforeEach(() => document.addEventListener("click", stop));
  afterEach(() => document.removeEventListener("click", stop));
  it("a row with a target opens it and marks it read; another org's row is labelled", async () => {
    const calls = mockApi([
      n("a", "2026-12-02T09:00:00Z", false, { title: "New lead assigned", path: "/leads/L1", organization_id: TEST_ORG_ID }),
      n("b", "2026-12-02T08:00:00Z", true, { title: "Viewing moved", path: "/viewings/A1", organization_id: OTHER_ORG }),
      n("c", "2026-12-02T07:00:00Z", true, { title: "Saved search match", path: "/saved-searches/9" }),
    ]);
    render(<NotificationsPage orgId={TEST_ORG_ID} />);
    const link = await screen.findByRole("link", { name: "Unread: New lead assigned" });
    expect(link).toHaveAttribute("href", `/w/${TEST_ORG_ID}/leads/L1`);
    expect(screen.getByRole("link", { name: "Viewing moved" })).toHaveAttribute("href", `/w/${OTHER_ORG}/calendar?open=A1`);
    expect(screen.getByText("In Beta Homes")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Saved search match" })).not.toBeInTheDocument();
    fireEvent.click(link);
    await waitFor(() => expect(calls.find((c) => c.path === "mark")?.body).toEqual({ ids: ["a"] }));
    fireEvent.click(screen.getByRole("link", { name: "Viewing moved" }));
    expect(calls.filter((c) => c.path === "mark")).toHaveLength(1); // already read: no second post
  });

  it("the bell closes when a notification is opened", async () => {
    mockApi([n("a", new Date().toISOString(), true, { title: "Enquiry", path: "/threads/T1" })]);
    render(<NotificationBell orgId={TEST_ORG_ID} />);
    fireEvent.click(await screen.findByRole("button", { name: "Notifications" }));
    const pop = await screen.findByRole("dialog");
    const link = within(pop).getByRole("link", { name: "Enquiry" });
    expect(link).toHaveAttribute("href", `/w/${TEST_ORG_ID}/inbox?thread=T1`);
    fireEvent.click(link);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("Notification bell", () => {
  it("shows the unread count; opening marks nothing; mark all; link to the full page", async () => {
    const calls = mockApi([n("a", new Date().toISOString(), false, { title: "Viewing tomorrow" }), n("b", new Date().toISOString(), true)]);
    render(<NotificationBell orgId={TEST_ORG_ID} />);
    const bell = await screen.findByRole("button", { name: "Notifications, 1 unread" });
    fireEvent.click(bell);
    const pop = await screen.findByRole("dialog");
    expect(within(pop).getByText("Viewing tomorrow")).toBeInTheDocument();
    expect(calls.some((c) => c.path === "mark")).toBe(false);
    expect(within(pop).getByRole("link", { name: "See all notifications" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/notifications`);
    fireEvent.click(within(pop).getByRole("button", { name: "Mark all as read" }));
    expect(await screen.findByRole("button", { name: "Notifications" })).toBeInTheDocument();
    expect(calls.find((c) => c.path === "mark")?.body).toEqual({ organization: TEST_ORG_ID });
  });
});
