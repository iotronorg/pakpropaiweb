/**
 * FE-ACC-002 invitations (SCR-ACC-008): the /account shell, the invitations page and the shells' banner,
 * against pakpropai@b25ddb2 MyInvitesView / InviteRespondView (membership.respond_to_invite).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { AccountShell, InvitesBanner, InvitesPage, type MyInvite } from "@/features/account";
import { isWorkspacePath, proxy } from "@/proxy";
import { NextRequest } from "next/server";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

const replace = jest.fn();
const push = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push, prefetch: jest.fn() }),
  usePathname: () => "/account/invites",
  useSearchParams: () => new URLSearchParams(),
}));

setupMswServer();
afterEach(() => {
  replace.mockReset();
  push.mockReset();
  sessionStorage.clear();
});

const INVITE: MyInvite = {
  id: 7, organization_id: TEST_ORG_ID, organization_name: "Acme Realty", invitee_phone: "+971500000006",
  invited_by_name: "Omar Owner", role: "sales_manager", employment_type: "freelance", status: "pending",
  created_at: "2026-12-01T08:00:00Z", expires_at: "2026-12-08T08:00:00Z", responded_at: null,
};
const OTHER: MyInvite = { ...INVITE, id: 9, organization_id: "99999999-2222-4333-8444-555555555555", organization_name: "Side Agency" };

/** A signed-in agent with no organization yet. */
const noOrg = { ...makeSession({ account: "agent" }), timeZone: "Asia/Dubai" };

function mockInvites(list: MyInvite[]) {
  const log: string[] = [];
  let open = [...list];
  server.use(
    http.get(apiUrl("/organizations/invites/"), () => HttpResponse.json(open)),
    http.post(apiUrl("/organizations/invites/:id/:action/"), ({ params }) => {
      log.push(`${params.action} ${params.id}`);
      const inv = open.find((i) => String(i.id) === params.id)!;
      open = open.filter((i) => i !== inv);
      const status = params.action === "accept" ? "accepted" : "declined";
      return HttpResponse.json({ invite: { ...inv, status }, membership: params.action === "accept" ? { id: "12", role: inv.role } : null });
    }),
  );
  return log;
}

const page = (session: ReturnType<typeof makeSession> | null = noOrg) =>
  renderWithProviders(
    <ToastProvider>
      <InvitesPage />
    </ToastProvider>,
    { session },
  );

describe("proxy", () => {
  const req = (path: string, cookies: Record<string, string> = {}) => {
    const r = new NextRequest(new URL(path, "http://app.test"));
    for (const [k, v] of Object.entries(cookies)) r.cookies.set(k, v);
    return r;
  };
  it("lets every signed-in account type reach /account; signed out → login with next", () => {
    for (const role of ["agent", "developer", "client", "admin"]) {
      expect(proxy(req("/account/invites", { access_token: "t", user_role: role })).headers.get("location")).toBeNull();
    }
    expect(proxy(req("/account/invites")).headers.get("location")).toBe(`http://app.test/login?next=${encodeURIComponent("/account/invites")}`);
    expect(isWorkspacePath("/account")).toBe(true);
    expect(isWorkspacePath("/accounting")).toBe(false);
  });
});

describe("invitations page", () => {
  it("lists open invites with organization, role, employment, inviter and expiry; accessible", async () => {
    mockInvites([INVITE]);
    const { container } = page();
    const card = (await screen.findByRole("heading", { name: "Acme Realty" })).closest("li")!;
    expect(within(card).getByText("Sales manager")).toBeInTheDocument();
    expect(within(card).getByText("Freelancer")).toBeInTheDocument();
    expect(within(card).getByText(/Invited by/)).toHaveTextContent("Invited by Omar Owner · expires 8 Dec 2026");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("accept: posts, refreshes the session before opening the new workspace", async () => {
    const log = mockInvites([INVITE]);
    let sessionCalls = 0;
    server.use(
      http.get(apiUrl("/auth/me/"), () => {
        sessionCalls++;
        return apiError(401, "not_authenticated", "x");
      }),
    );
    page();
    fireEvent.click(await screen.findByRole("button", { name: "Accept" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}`));
    expect(log).toEqual(["accept 7"]);
    expect(sessionCalls).toBeGreaterThan(0);
    expect(screen.getByText("You joined Acme Realty")).toBeInTheDocument();
  });

  it("a voided invite (409) explains and leaves the list", async () => {
    mockInvites([INVITE]);
    server.use(
      http.post(apiUrl("/organizations/invites/:id/accept/"), () => {
        server.use(http.get(apiUrl("/organizations/invites/"), () => HttpResponse.json([])));
        return apiError(409, "membership_conflict", "This invitation is no longer valid.");
      }),
    );
    page();
    fireEvent.click(await screen.findByRole("button", { name: "Accept" }));
    expect(await screen.findByText(/no longer valid\. Ask the organization/)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    expect(await screen.findByText("No invitations")).toBeInTheDocument();
  });

  it("no free agent seat (402): explains and the invitation stays (UX-J11)", async () => {
    mockInvites([INVITE]);
    server.use(http.post(apiUrl("/organizations/invites/:id/accept/"), () => apiError(402, "billing.agent_seats_full", "All 2 agent seats on this plan are in use.")));
    page();
    fireEvent.click(await screen.findByRole("button", { name: "Accept" }));
    expect(await screen.findByText(/Acme Realty has no free agent seat right now\. Your invitation stays open/)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Acme Realty" })).toBeInTheDocument();
  });

  it("decline asks first, then posts and confirms", async () => {
    const log = mockInvites([INVITE, OTHER]);
    page();
    const card = (await screen.findByRole("heading", { name: "Side Agency" })).closest("li")!;
    fireEvent.click(within(card).getByRole("button", { name: "Decline" }));
    const dialog = await screen.findByRole("dialog", { name: "Decline the invitation from Side Agency?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Decline" }));
    await waitFor(() => expect(log).toEqual(["decline 9"]));
    expect(await screen.findByText("Invitation from Side Agency declined")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Side Agency" })).toBeNull());
    expect(screen.getByRole("heading", { name: "Acme Realty" })).toBeInTheDocument();
  });

  it("empty state", async () => {
    page();
    expect(await screen.findByText("No invitations")).toBeInTheDocument();
  });
});

describe("invitations banner", () => {
  it("names the organization, links to the page, and 'Hide for now' holds until a new invite", async () => {
    mockInvites([INVITE]);
    const first = renderWithProviders(<InvitesBanner />, { session: noOrg });
    const region = await screen.findByRole("region", { name: "Invitations" });
    expect(region).toHaveTextContent("Acme Realty invited you to join their team.");
    expect(within(region).getByRole("link", { name: "Review" })).toHaveAttribute("href", "/account/invites");
    fireEvent.click(within(region).getByRole("button", { name: "Hide for now" }));
    expect(screen.queryByRole("region", { name: "Invitations" })).toBeNull();
    first.unmount();

    // Same invite on another page: still hidden. A second invite: shown again, counted.
    renderWithProviders(<InvitesBanner />, { session: noOrg }).unmount();
    mockInvites([INVITE, OTHER]);
    renderWithProviders(<InvitesBanner />, { session: noOrg });
    expect(await screen.findByRole("region", { name: "Invitations" })).toHaveTextContent("You have 2 invitations to join a team.");
  });

  it("nothing when there are no invites", async () => {
    let asked = false;
    server.use(http.get(apiUrl("/organizations/invites/"), () => ((asked = true), HttpResponse.json([]))));
    renderWithProviders(<InvitesBanner />, { session: noOrg });
    await waitFor(() => expect(asked).toBe(true));
    expect(screen.queryByRole("region")).toBeNull();
  });
});

describe("account shell", () => {
  it("signed out → login with next", async () => {
    server.use(http.get(apiUrl("/auth/me/"), () => apiError(401, "not_authenticated", "Not signed in.")));
    renderWithProviders(<AccountShell>content</AccountShell>);
    await waitFor(() => expect(replace).toHaveBeenCalledWith(`/login?next=${encodeURIComponent("/account/invites")}`));
    expect(screen.queryByText("content")).toBeNull();
  });

  it("signed in: content, back to the workspace for members, to /client for a consumer", () => {
    const member = makeSession({ account: "developer", role: "owner" });
    const a = renderWithProviders(<AccountShell>content</AccountShell>, { session: member });
    expect(screen.getByText("content")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to RealTron" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}`);
    a.unmount();
    renderWithProviders(<AccountShell>content</AccountShell>, { session: makeSession({ account: "client" }) });
    expect(screen.getByText("content")).toBeInTheDocument();
    // A consumer goes back to their `/client` page (FE-PUB-004).
    expect(screen.getByRole("link", { name: "Back to RealTron" })).toHaveAttribute("href", "/client");
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });
});
