/**
 * FE-SHELL-001 — workspace app shell: capability-driven sidebar, workspace
 * switcher, profile menu, mobile bottom bar, collapse preference.
 */
import { act, fireEvent, screen, within } from "@testing-library/react";
import { axe } from "jest-axe";
import { AppShell } from "@/components/layout/workspace/AppShell";
import { TooltipProvider } from "@/components/ui/Tooltip";
import { SESSION_QUERY_KEY } from "@/lib/session/use-session";
import type { OrgRole, Session } from "@/lib/session/types";
import { useShellStore } from "@/store/shell";
import { makeSession, OTHER_ORG_ID, TEST_ORG_ID } from "@/test/fixtures";
import { createTestQueryClient, renderWithProviders } from "@/test/render";
import { http, HttpResponse } from "msw";
import { apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
// The header bell (FE-CRM-007) polls the person's notifications.
beforeEach(() => server.use(http.get(apiUrl("/notifications/"), () => HttpResponse.json({ count: 0, unread_count: 2, results: [] }))));

const push = jest.fn();
const replace = jest.fn();
let pathname = `/w/${TEST_ORG_ID}`;
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace, prefetch: jest.fn() }),
  usePathname: () => pathname,
}));

const signOut = jest.fn().mockResolvedValue(undefined);
jest.mock("@/lib/session/use-session", () => ({
  ...jest.requireActual("@/lib/session/use-session"),
  signOut: (...args: unknown[]) => signOut(...args),
}));

let lg = false;
beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  window.matchMedia = ((query: string) => ({
    matches: lg && query.includes("1024"),
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  lg = false;
  pathname = `/w/${TEST_ORG_ID}`;
  push.mockReset();
  replace.mockReset();
  signOut.mockClear();
  useShellStore.setState({ collapsedByUser: {} });
});

function renderShell(session: Session, orgId = TEST_ORG_ID) {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(SESSION_QUERY_KEY, session);
  return renderWithProviders(
    <TooltipProvider>
      <AppShell orgId={orgId}>
        <h1>Page content</h1>
      </AppShell>
    </TooltipProvider>,
    { session, orgId, queryClient },
  );
}

const sidebar = () => screen.getByRole("navigation", { name: "Main" });

function asRole(role: OrgRole, extra: Partial<Session> = {}): Session {
  return { ...makeSession({ account: "developer", role }), ...extra };
}

describe("AppShell sidebar", () => {
  it("marks the current page; every item links into the workspace", () => {
    renderShell(asRole("owner"));
    const nav = within(sidebar());
    expect(nav.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(nav.getByRole("link", { name: "Home" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}`);
    // Built screens link into the workspace (Billing: FE-BILL-001, Routing: FE-CRM-006, Leads: FE-CRM-001, Analytics: FE-ANL-002, AI: FE-ANL-004).
    // No item is left on a legacy page (FE-SHELL-002's "Old version" links are unused since Billing shipped).
    expect(nav.getByRole("link", { name: "Billing" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/billing`);
    expect(nav.queryByText(/Old version/)).not.toBeInTheDocument();
    expect(nav.getByRole("link", { name: "AI assistant" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/ai`);
    expect(nav.getByRole("link", { name: "Analytics" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/analytics`);
    expect(nav.getByRole("link", { name: "Leads" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/leads`);
    expect(nav.getByRole("link", { name: "Routing" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/routing`);
    expect(screen.getByRole("main")).toHaveTextContent("Page content");
  });

  it("follows capabilities: a viewer gets no Inbox, Leads, Settings or Billing", () => {
    renderShell(asRole("viewer"));
    const nav = within(sidebar());
    // Viewers get totals only: no Pipeline (owner decision, FBG-062).
    for (const hidden of ["Inbox", "Leads", "Tasks", "Calendar", "Settings", "Billing", "Pipeline"]) {
      expect(nav.queryByText(hidden)).not.toBeInTheDocument();
    }
    for (const shown of ["Home", "Listings"]) {
      expect(nav.getByText(shown)).toBeInTheDocument();
    }
  });

  it("collapses on large screens and remembers the choice per user", () => {
    lg = true;
    renderShell(asRole("owner"));
    expect(within(sidebar()).getByText("Insights")).toBeInTheDocument(); // group headings only when expanded
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(useShellStore.getState().collapsedByUser["user-1"]).toBe(true);
    expect(within(sidebar()).queryByText("Insights")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toHaveAttribute("aria-expanded", "false");
  });
});

describe("AppShell header", () => {
  it("switches workspace", async () => {
    const session = asRole("owner");
    session.memberships.push({ organization: { id: OTHER_ORG_ID, name: "Beta Homes" }, role: "agent", isPrimary: false });
    renderShell(session);
    fireEvent.keyDown(screen.getByRole("button", { name: "Switch workspace" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Beta Homes" }));
    expect(push).toHaveBeenCalledWith(`/w/${OTHER_ORG_ID}`);
  });

  it("signs out from the profile menu", async () => {
    renderShell(asRole("owner"));
    fireEvent.keyDown(screen.getByRole("button", { name: "Account menu" }), { key: "Enter" });
    await act(async () => fireEvent.click(await screen.findByRole("menuitem", { name: "Sign out" })));
    expect(signOut).toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith("/login");
  });
});

describe("AppShell profile menu (FE-ORG-007)", () => {
  it("opens the agent profile for an account with one, and not without", async () => {
    const agentSession = asRole("owner");
    agentSession.hasAgentProfile = true;
    const { unmount } = renderShell(agentSession);
    fireEvent.keyDown(screen.getByRole("button", { name: "Account menu" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "My agent profile" }));
    expect(push).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/profile`);
    unmount();

    renderShell(asRole("owner"));
    fireEvent.keyDown(screen.getByRole("button", { name: "Account menu" }), { key: "Enter" });
    await screen.findByRole("menuitem", { name: "Sign out" });
    expect(screen.queryByRole("menuitem", { name: "My agent profile" })).not.toBeInTheDocument();
  });

  it("opens viewing hours for an account with an agent profile, and not without (UX-AUD-010)", async () => {
    const agentSession = asRole("owner");
    agentSession.hasAgentProfile = true;
    const { unmount } = renderShell(agentSession);
    fireEvent.keyDown(screen.getByRole("button", { name: "Account menu" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Viewing hours" }));
    expect(push).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/availability`);
    unmount();

    renderShell(asRole("owner"));
    fireEvent.keyDown(screen.getByRole("button", { name: "Account menu" }), { key: "Enter" });
    await screen.findByRole("menuitem", { name: "Sign out" });
    expect(screen.queryByRole("menuitem", { name: "Viewing hours" })).not.toBeInTheDocument();
  });

  it("has no legacy dashboard entry: the workspace switcher reaches every workspace (UX-AUD-003)", async () => {
    renderShell(asRole("owner"));
    fireEvent.keyDown(screen.getByRole("button", { name: "Account menu" }), { key: "Enter" });
    await screen.findByRole("menuitem", { name: "Sign out" });
    expect(screen.queryByRole("menuitem", { name: /dashboard/i })).not.toBeInTheDocument();
  });
});

describe("AppShell mobile bar", () => {
  it("shows Home, Inbox, Leads, Calendar and More; More lists the rest", async () => {
    renderShell(asRole("owner"));
    const bar = within(screen.getByRole("navigation", { name: "Quick navigation" }));
    expect(bar.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Home", "Inbox", "Leads", "Calendar", "More"]);
    fireEvent.click(bar.getByRole("button", { name: "More" }));
    const sheet = await screen.findByRole("dialog", { name: "More" });
    expect(within(sheet).getByText("Billing")).toBeInTheDocument();
    expect(within(sheet).queryByText("Inbox")).not.toBeInTheDocument();
  });

});

describe("AppShell accessibility", () => {
  it("has no axe violations", async () => {
    const { container } = renderShell(asRole("owner"));
    expect(await screen.findByRole("button", { name: "Notifications, 2 unread" })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
