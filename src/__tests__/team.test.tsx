/**
 * FE-ORG-004 Team (SCR-ORG-090…094) against backend shapes and policy (pakpropai@b25ddb2
 * apps/organizations/views.py OrgMembershipView/OrgInviteListView/OrgInviteRevokeView/
 * OrgMembershipDetailView/OrgOwnershipTransferView, membership.py check_invite/change_role/remove_member/
 * transfer_ownership).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import {
  TeamPage,
  canManageMember,
  cleanPhone,
  grantableRoles,
  sortMembers,
  transferCandidates,
  validPhone,
  type Invite,
  type Member,
} from "@/features/team";
import type { Application } from "@/features/team/api";
import { visibleNav } from "@/components/layout/workspace/nav";
import { capabilitiesFor } from "@/lib/permissions";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import type { OrgRole } from "@/lib/session/types";
import { SESSION_QUERY_KEY } from "@/lib/session/use-session";

setupMswServer();

const member = (id: string, role: OrgRole, name: string, extra: Partial<Member> = {}): Member => ({
  id, user_id: `u-${id}`, user_phone: `+97150000000${id}`, user_name: name, agent_id: null, role,
  employment_type: "internal", is_active: true, joined_at: "2026-11-02T08:00:00Z", ...extra,
});

// The session user is "user-1": make the owner row that user.
const OWNER = member("1", "owner", "Test User", { user_id: "user-1" });
const ADMIN = member("2", "org_admin", "Amira Admin");
const AGENT = member("3", "agent", "Bilal Agent");
const MANAGER = member("4", "team_manager", "Carla Manager", { employment_type: "freelance" });
const ROSTER = [AGENT, MANAGER, ADMIN, OWNER];

const INVITE: Invite = {
  id: 7, organization_id: TEST_ORG_ID, organization_name: "Acme Realty", invitee_phone: "+971509998877",
  invited_by_name: "Test User", role: "agent", employment_type: "internal", status: "pending",
  created_at: "2026-12-01T08:00:00Z", expires_at: "2026-12-08T08:00:00Z", responded_at: null,
};

const as = (role: OrgRole, selfId = "user-1") => {
  const s = { ...makeSession({ account: "developer", role }), timeZone: "Asia/Dubai" };
  return { ...s, user: { ...s.user, id: selfId } };
};
const page = (session = as("owner")) =>
  renderWithProviders(
    <ToastProvider>
      <TeamPage orgId={TEST_ORG_ID} />
    </ToastProvider>,
    { session, orgId: TEST_ORG_ID },
  );

/** Roster without phones, as non-admin staff receive it (FBG-037). */
const hidePhones = (list: Member[]) => list.map((m) => ({ ...m, user_phone: null }));

const APPLICANT: Application = {
  id: 41, name: "Dania Applicant", phone: "+971501112233", email: "dania@example.com", agent_type: "individual",
  employment_type: "internal", license_number: "BRN-5521", years_experience: 3, primary_city: "Dubai", cities: ["Dubai"],
  areas: [], specializations: [], bio: "", registration_status: "pending", applied_at: "2026-12-10T09:00:00Z",
} as Application;

function mockTeam(opts: { members?: Member[]; invites?: Invite[]; applications?: Application[]; decide?: () => Response | undefined } = {}) {
  const log: Array<{ method: string; path: string; body?: unknown }> = [];
  let members = [...(opts.members ?? ROSTER)];
  let invites = [...(opts.invites ?? [])];
  let applications = [...(opts.applications ?? [])];
  server.use(
    http.get(apiUrl("/billing/usage/"), () => HttpResponse.json({ plan: "basic", limits: {}, usage: { agents: { used: 3, limit: 10, remaining: 7 } } })),
    http.get(apiUrl("/organizations/me/applications/"), () => {
      log.push({ method: "GET", path: "applications" });
      return HttpResponse.json(applications);
    }),
    http.post(apiUrl("/organizations/me/applications/:id/:action/"), async ({ params, request }) => {
      const body = params.action === "reject" ? await request.json() : undefined;
      log.push({ method: "POST", path: `applications/${params.id}/${params.action}`, body });
      const refused = opts.decide?.();
      if (refused) return refused;
      applications = applications.filter((a) => String(a.id) !== params.id);
      return params.action === "approve" ? HttpResponse.json({ detail: "Agent approved.", member_id: "9" }) : new HttpResponse(null, { status: 204 });
    }),
    http.get(apiUrl("/organizations/me/members/"), () => {
      log.push({ method: "GET", path: "members" });
      return HttpResponse.json(members);
    }),
    http.get(apiUrl("/organizations/me/invites/"), () => {
      log.push({ method: "GET", path: "invites" });
      return HttpResponse.json(invites);
    }),
    http.post(apiUrl("/organizations/me/members/"), async ({ request }) => {
      const body = (await request.json()) as Record<string, string>;
      log.push({ method: "POST", path: "members", body });
      const inv = { ...INVITE, id: 8, invitee_phone: body.phone, role: body.role as OrgRole, employment_type: body.employment_type };
      invites = [...invites, inv];
      return HttpResponse.json(inv, { status: 201 });
    }),
    http.delete(apiUrl("/organizations/me/invites/:id/"), ({ params }) => {
      log.push({ method: "DELETE", path: `invites/${params.id}` });
      invites = invites.filter((i) => String(i.id) !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.patch(apiUrl("/organizations/me/members/:id/"), async ({ params, request }) => {
      const body = (await request.json()) as Record<string, string>;
      log.push({ method: "PATCH", path: `members/${params.id}`, body });
      members = members.map((m) => (m.id === params.id ? { ...m, role: body.role as OrgRole, employment_type: body.employment_type } : m));
      return HttpResponse.json(members.find((m) => m.id === params.id));
    }),
    http.delete(apiUrl("/organizations/me/members/:id/"), ({ params }) => {
      log.push({ method: "DELETE", path: `members/${params.id}` });
      members = members.filter((m) => m.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(apiUrl("/organizations/me/ownership/transfer/"), async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      log.push({ method: "POST", path: "transfer", body });
      members = members.map((m) => (m.id === String(body.membership_id) ? { ...m, role: "owner" } : m.role === "owner" ? { ...m, role: "org_admin" } : m));
      return HttpResponse.json({ organization_id: TEST_ORG_ID, owner: members.find((m) => m.role === "owner") });
    }),
  );
  return log;
}

describe("team helpers (mirror membership.py)", () => {
  it("grantable roles: never owner; org admin only for the owner; none for other staff", () => {
    expect(grantableRoles("owner")).toEqual(["org_admin", "team_manager", "sales_manager", "crm_operator", "agent", "freelance_agent", "viewer"]);
    expect(grantableRoles("org_admin")).not.toContain("org_admin");
    expect(grantableRoles("org_admin")).not.toContain("owner");
    expect(grantableRoles("team_manager")).toEqual([]);
  });

  it("who can be managed: not the owner, not yourself, org admins only by the owner", () => {
    expect(canManageMember("owner", ADMIN, "user-1")).toBe(true);
    expect(canManageMember("org_admin", ADMIN, "user-9")).toBe(false);
    expect(canManageMember("org_admin", AGENT, "user-9")).toBe(true);
    expect(canManageMember("owner", OWNER, "user-1")).toBe(false);
    expect(canManageMember("org_admin", ADMIN, ADMIN.user_id)).toBe(false);
    expect(canManageMember("team_manager", AGENT, "user-1")).toBe(false);
  });

  it("transfer candidates are other active org admins; roster sorts by role then name; E.164 phones", () => {
    expect(transferCandidates(ROSTER, "user-1").map((m) => m.id)).toEqual(["2"]);
    expect(transferCandidates([...ROSTER, member("5", "org_admin", "Gone", { is_active: false })], "user-1").map((m) => m.id)).toEqual(["2"]);
    expect(sortMembers(ROSTER).map((m) => m.role)).toEqual(["owner", "org_admin", "team_manager", "agent"]);
    expect(cleanPhone("+971 50-123 4567")).toBe("+971501234567");
    expect(validPhone("+971 50 123 4567")).toBe(true);
    expect(validPhone("0501234567")).toBe(false);
    expect(validPhone("+97150")).toBe(false);
  });

  it("the Team nav item is a built screen for staff, not a legacy link", () => {
    const caps = capabilitiesFor(makeSession({ account: "developer", role: "team_manager" }), { orgId: TEST_ORG_ID });
    const item = visibleNav(caps, { includePlanned: false, accountType: "developer" }).find((i) => i.key === "team");
    expect(item).toBeDefined();
    expect(item?.legacyHref).toBeUndefined();
  });
});

describe("Team page", () => {
  it("owner: roster with phones, You badge, manage only where the policy allows; accessible", async () => {
    mockTeam();
    const { container } = page();
    const table = await screen.findByRole("table");
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows.map((r) => within(r).getAllByRole("cell")[0]!.textContent)).toEqual([
      expect.stringContaining("Test User"), expect.stringContaining("Amira Admin"), expect.stringContaining("Carla Manager"), expect.stringContaining("Bilal Agent"),
    ]);
    expect(within(rows[0]!).getByText("You")).toBeInTheDocument();
    expect(within(rows[0]!).queryByRole("button", { name: /Manage/ })).toBeNull();
    expect(within(table).getByRole("button", { name: "Manage Amira Admin" })).toBeInTheDocument();
    expect(within(table).getByRole("button", { name: "Manage Bilal Agent" })).toBeInTheDocument();
    expect(within(table).getByText("Freelancer")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Phone" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Transfer ownership" })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("org admin: can't manage other admins or transfer ownership", async () => {
    mockTeam();
    page(as("org_admin", ADMIN.user_id));
    const table = await screen.findByRole("table");
    expect(within(table).queryByRole("button", { name: "Manage Amira Admin" })).toBeNull();
    expect(within(table).getByRole("button", { name: "Manage Bilal Agent" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Transfer ownership" })).toBeNull();
    expect(screen.getByRole("button", { name: "Invite member" })).toBeInTheDocument();
  });

  it("other staff: read-only roster without phones, no invites requested", async () => {
    const log = mockTeam({ members: hidePhones(ROSTER) });
    page(as("team_manager", MANAGER.user_id));
    await screen.findByRole("table");
    expect(screen.getByText("Phone numbers are shown only to owners and admins.")).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Phone" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Manage|Invite member/ })).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(log.some((l) => l.path === "invites" || l.path === "applications")).toBe(false);
  });

  it("no team capability: explanation, no requests", async () => {
    const log = mockTeam();
    page(as("viewer"));
    expect(await screen.findByText("Team isn't available to you")).toBeInTheDocument();
    expect(log).toEqual([]);
  });

  it("search filters by name or phone digits", async () => {
    mockTeam();
    page();
    await screen.findByRole("table");
    fireEvent.change(screen.getByRole("searchbox", { name: "Search by name or phone" }), { target: { value: "bilal" } });
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(2);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "0000004" } });
    expect(within(screen.getByRole("table")).getByText("Carla Manager")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    expect(screen.getByText("No members match your search")).toBeInTheDocument();
  });
});

describe("invites", () => {
  it("validates the phone before sending, then sends a cleaned invite and shows it as pending", async () => {
    const log = mockTeam();
    page();
    await screen.findByRole("table");
    fireEvent.click(screen.getByRole("button", { name: "Invite member" }));
    const dialog = await screen.findByRole("dialog", { name: "Invite a member" });
    fireEvent.change(within(dialog).getByLabelText(/Phone number/), { target: { value: "0501234567" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send invite" }));
    expect(await within(dialog).findByText(/international format, e\.g\./)).toBeInTheDocument();
    expect(log.some((l) => l.method === "POST")).toBe(false);

    fireEvent.change(within(dialog).getByLabelText(/Phone number/), { target: { value: "+971 50 111 2233" } });
    fireEvent.click(within(dialog).getByRole("radio", { name: /Freelancer/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Send invite" }));
    // UX-AUD-031: the dialog stays open with the message to send them (no account → no WhatsApp notice).
    const sent = await screen.findByRole("dialog", { name: "Invite sent" });
    expect(log.find((l) => l.method === "POST")?.body).toEqual({ phone: "+971501112233", role: "agent", employment_type: "freelance" });
    const text = (within(sent).getByLabelText("Message to send them") as HTMLTextAreaElement).value;
    expect(text).toContain("as Agent");
    expect(text).toContain("/login?next=/account/invites");
    expect(text).toContain("+971 50 1112233");
    fireEvent.click(within(sent).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByRole("tab", { name: "Pending invites", selected: true })).toBeInTheDocument();
    expect(await screen.findByText("+971 50 1112233")).toBeInTheDocument();
  });

  it("copies the invite message, then starts a new invite", async () => {
    mockTeam();
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    page();
    await screen.findByRole("table");
    fireEvent.click(screen.getByRole("button", { name: "Invite member" }));
    const dialog = await screen.findByRole("dialog", { name: "Invite a member" });
    fireEvent.change(within(dialog).getByLabelText(/Phone number/), { target: { value: "+971501112233" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send invite" }));
    const sent = await screen.findByRole("dialog", { name: "Invite sent" });
    fireEvent.click(within(sent).getByRole("button", { name: "Copy message" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining("has invited you to join their team")));
    expect(await within(sent).findByRole("button", { name: "Copied" })).toBeInTheDocument();
    fireEvent.click(within(sent).getByRole("button", { name: "Invite someone else" }));
    const again = await screen.findByRole("dialog", { name: "Invite a member" });
    expect(within(again).getByLabelText(/Phone number/)).toHaveValue("");
  });

  it("someone already in the team: names them without asking the server (UX-AUD-032)", async () => {
    const log = mockTeam();
    page();
    await screen.findByRole("table");
    fireEvent.click(screen.getByRole("button", { name: "Invite member" }));
    const dialog = await screen.findByRole("dialog", { name: "Invite a member" });
    fireEvent.change(within(dialog).getByLabelText(/Phone number/), { target: { value: AGENT.user_phone! } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send invite" }));
    expect(await within(dialog).findByText(/Bilal Agent is already in your team/)).toBeInTheDocument();
    expect(log.some((l) => l.method === "POST")).toBe(false);
  });

  it("a number already invited: explains in words and opens the pending invites", async () => {
    mockTeam();
    server.use(http.post(apiUrl("/organizations/me/members/"), () => apiError(409, "membership_conflict", "User already has a pending invitation to this organization.")));
    page();
    await screen.findByRole("table");
    fireEvent.click(screen.getByRole("button", { name: "Invite member" }));
    const dialog = await screen.findByRole("dialog", { name: "Invite a member" });
    fireEvent.change(within(dialog).getByLabelText(/Phone number/), { target: { value: "+971500000404" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send invite" }));
    expect(await within(dialog).findByText(/already has an invite waiting/)).toBeInTheDocument();
    expect(within(dialog).queryByText(/User already has/)).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "See pending invites" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByRole("tab", { name: "Pending invites", selected: true })).toBeInTheDocument();
  });

  it("no free agent seat: says so before sending, other roles can still be invited (UX-J11)", async () => {
    const log = mockTeam();
    server.use(http.get(apiUrl("/billing/usage/"), () => HttpResponse.json({ plan: "trial", limits: {}, usage: { agents: { used: 2, limit: 2, remaining: 0 } } })));
    page();
    await screen.findByRole("table");
    fireEvent.click(screen.getByRole("button", { name: "Invite member" }));
    const dialog = await screen.findByRole("dialog", { name: "Invite a member" });
    expect(await within(dialog).findByText(/All 2 agent seats on your plan are in use/)).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "See plans" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/billing`);
    expect(screen.getByRole("button", { name: "Send invite" })).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("combobox", { name: "Role" }));
    fireEvent.click(await screen.findByRole("option", { name: "Viewer" }));
    expect(within(dialog).queryByText(/agent seats on your plan are in use/)).toBeNull();
    fireEvent.change(within(dialog).getByLabelText(/Phone number/), { target: { value: "+971501112233" } });
    fireEvent.click(screen.getByRole("button", { name: "Send invite" }));
    await screen.findByRole("dialog", { name: "Invite sent" });
    expect(log.find((l) => l.method === "POST")?.body).toMatchObject({ role: "viewer" });
  });

  it("a seat refusal from the server is explained with a way to the plans", async () => {
    mockTeam();
    server.use(http.post(apiUrl("/organizations/me/members/"), () => apiError(402, "billing.agent_seats_full", "All 2 agent seats on this plan are in use.")));
    page();
    await screen.findByRole("table");
    fireEvent.click(screen.getByRole("button", { name: "Invite member" }));
    const dialog = await screen.findByRole("dialog", { name: "Invite a member" });
    fireEvent.change(within(dialog).getByLabelText(/Phone number/), { target: { value: "+971501112233" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send invite" }));
    expect(await within(dialog).findByText(/All agent seats on your plan are in use\. Choose a bigger plan/)).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "See plans" })).toBeInTheDocument();
  });

  it("describes the chosen role (UX-AUD-033)", async () => {
    mockTeam();
    page();
    await screen.findByRole("table");
    fireEvent.click(screen.getByRole("button", { name: "Invite member" }));
    const dialog = await screen.findByRole("dialog", { name: "Invite a member" });
    expect(within(dialog).getByText(/Works the leads and chats given to them/)).toBeInTheDocument();
  });

  it("org admin's role list has no Admin or Owner", async () => {
    mockTeam();
    page(as("org_admin", ADMIN.user_id));
    await screen.findByRole("table");
    fireEvent.click(screen.getByRole("button", { name: "Invite member" }));
    const dialog = await screen.findByRole("dialog", { name: "Invite a member" });
    fireEvent.click(within(dialog).getByRole("combobox", { name: "Role" }));
    const names = (await screen.findAllByRole("option")).map((o) => o.textContent);
    expect(names).not.toContain("Admin");
    expect(names).not.toContain("Owner");
    expect(names).toContain("Team manager");
  });

  it("lists pending invites and revokes after confirmation", async () => {
    const log = mockTeam({ invites: [INVITE] });
    page();
    await screen.findByRole("table");
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Pending invites" }));
    fireEvent.click(screen.getByRole("tab", { name: "Pending invites" }));
    expect(await screen.findByText("+971 50 9998877")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Revoke" }));
    const confirm = await screen.findByRole("dialog", { name: "Revoke this invite?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Revoke" }));
    await waitFor(() => expect(log.some((l) => l.method === "DELETE" && l.path === "invites/7")).toBe(true));
    expect(await screen.findByText("No pending invites")).toBeInTheDocument();
  });
  it("a revoke the backend refuses stays open with its reason", async () => {
    mockTeam({ invites: [INVITE] });
    server.use(http.delete(apiUrl("/organizations/me/invites/:id/"), () => apiError(409, "membership_conflict", "This invitation was already accepted.")));
    page();
    await screen.findByRole("table");
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Pending invites" }));
    fireEvent.click(screen.getByRole("tab", { name: "Pending invites" }));
    fireEvent.click(await screen.findByRole("button", { name: "Revoke" }));
    const confirm = await screen.findByRole("dialog", { name: "Revoke this invite?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Revoke" }));
    expect(await within(confirm).findByText(/already accepted/)).toBeInTheDocument();
  });
});

describe("member drawer", () => {
  it("changes employment type (role kept) and confirms", async () => {
    const log = mockTeam();
    page();
    fireEvent.click(within(await screen.findByRole("table")).getByRole("button", { name: "Manage Bilal Agent" }));
    const sheet = await screen.findByRole("dialog", { name: "Bilal Agent" });
    const save = within(sheet).getByRole("button", { name: "Save changes" });
    expect(save).toBeDisabled();
    fireEvent.click(within(sheet).getByRole("radio", { name: /Freelancer/ }));
    fireEvent.click(save);
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Bilal Agent" })).toBeNull());
    expect(log.find((l) => l.method === "PATCH")).toEqual({ method: "PATCH", path: "members/3", body: { role: "agent", employment_type: "freelance" } });
    expect(await screen.findByText("Bilal Agent updated")).toBeInTheDocument();
  });

  it("shows the backend's refusal in the drawer", async () => {
    mockTeam();
    server.use(http.patch(apiUrl("/organizations/me/members/:id/"), () => apiError(403, "membership_forbidden", "Only the organization owner can grant this role.")));
    page();
    fireEvent.click(within(await screen.findByRole("table")).getByRole("button", { name: "Manage Bilal Agent" }));
    const sheet = await screen.findByRole("dialog", { name: "Bilal Agent" });
    fireEvent.click(within(sheet).getByRole("radio", { name: /Freelancer/ }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Save changes" }));
    expect(await within(sheet).findByText("Couldn't save the change")).toBeInTheDocument();
  });

  it("removes a member after confirmation", async () => {
    const log = mockTeam();
    page();
    fireEvent.click(within(await screen.findByRole("table")).getByRole("button", { name: "Manage Bilal Agent" }));
    const sheet = await screen.findByRole("dialog", { name: "Bilal Agent" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Remove from team" }));
    const confirm = await screen.findByRole("dialog", { name: "Remove Bilal Agent?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Remove from team" }));
    await waitFor(() => expect(log.some((l) => l.method === "DELETE" && l.path === "members/3")).toBe(true));
    expect(await screen.findByText("Bilal Agent removed from the team")).toBeInTheDocument();
    await waitFor(() => expect(within(screen.getByRole("table")).queryByText("Bilal Agent")).toBeNull());
  });
});

describe("ownership transfer", () => {
  it("needs an admin and the typed organization name; sends an integer id and refreshes the session", async () => {
    const log = mockTeam();
    const { queryClient } = page();
    await screen.findByRole("table");
    fireEvent.click(screen.getByRole("button", { name: "Transfer ownership" }));
    const dialog = await screen.findByRole("dialog", { name: "Transfer ownership" });
    const go = within(dialog).getByRole("button", { name: "Transfer ownership" });
    expect(go).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("combobox", { name: "New owner" }));
    fireEvent.click(await screen.findByRole("option", { name: "Amira Admin" }));
    fireEvent.change(within(dialog).getByRole("textbox", { name: /to confirm/ }), { target: { value: "acme" } });
    expect(go).toBeDisabled();
    fireEvent.change(within(dialog).getByRole("textbox", { name: /to confirm/ }), { target: { value: "acme realty" } });
    expect(go).toBeEnabled();
    fireEvent.click(go);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(log.find((l) => l.path === "transfer")?.body).toEqual({ membership_id: 2 });
    expect(await screen.findByText("Amira Admin is now the owner")).toBeInTheDocument();
    expect(queryClient.getQueryState(SESSION_QUERY_KEY)?.isInvalidated).toBe(true);
  });

  it("explains when no one can receive ownership", async () => {
    mockTeam({ members: [OWNER, AGENT] });
    page();
    await screen.findByRole("table");
    fireEvent.click(screen.getByRole("button", { name: "Transfer ownership" }));
    expect(await screen.findByText("No one can receive ownership yet")).toBeInTheDocument();
  });
});

describe("agent applications (KI-FE-085, FBG-175)", () => {
  const openTab = async (name: RegExp | string) => {
    await screen.findByRole("table");
    const tab = await screen.findByRole("tab", { name });
    fireEvent.mouseDown(tab);
    fireEvent.click(tab);
  };

  it("the tab counts waiting applications; approving confirms, sends, and empties the list; accessible", async () => {
    const log = mockTeam({ applications: [APPLICANT] });
    const { container } = page(as("org_admin", ADMIN.user_id));
    await openTab("Applications (1)");
    expect(await screen.findByText("Dania Applicant")).toBeInTheDocument();
    expect(screen.getByText("BRN-5521")).toBeInTheDocument();
    expect(screen.getByText(/3 years of experience/)).toBeInTheDocument();
    expect(screen.queryByText(/old page/i)).toBeNull(); // the legacy link is gone
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    const confirm = await screen.findByRole("dialog", { name: "Approve this agent?" });
    expect(within(confirm).getByText(/takes one agent seat/)).toBeInTheDocument();
    fireEvent.click(within(confirm).getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(log.some((l) => l.path === "applications/41/approve")).toBe(true));
    expect(await screen.findByText("Dania Applicant has joined your team")).toBeInTheDocument();
    expect(await screen.findByText("No applications waiting")).toBeInTheDocument();
    // The roster is marked stale too: back on Members it is asked for again (the new agent shows there).
    const before = log.filter((l) => l.path === "members").length;
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Members" }));
    fireEvent.click(screen.getByRole("tab", { name: "Members" }));
    await waitFor(() => expect(log.filter((l) => l.path === "members").length).toBeGreaterThan(before));
  });

  it("rejecting needs a reason, then sends it", async () => {
    const log = mockTeam({ applications: [APPLICANT] });
    page();
    await openTab("Applications (1)");
    fireEvent.click(await screen.findByRole("button", { name: "Reject" }));
    const dialog = await screen.findByRole("dialog", { name: "Reject this application?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));
    expect((await within(dialog).findAllByText("Say why the application is not accepted.")).length).toBeGreaterThan(0);
    expect(log.some((l) => l.path.endsWith("/reject"))).toBe(false);
    fireEvent.change(within(dialog).getByRole("textbox", { name: /Reason/ }), { target: { value: "  No licence on file " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));
    await waitFor(() => expect(log.find((l) => l.path === "applications/41/reject")?.body).toEqual({ rejection_reason: "No licence on file" }));
    expect(await screen.findByText("No applications waiting")).toBeInTheDocument();
  });

  it("no free seat: explains in the dialog and keeps it open", async () => {
    mockTeam({ applications: [APPLICANT], decide: () => HttpResponse.json({ detail: "Agent seat limit reached.", code: "plan_limit_exceeded" }, { status: 402 }) });
    page();
    await openTab("Applications (1)");
    fireEvent.click(await screen.findByRole("button", { name: "Approve" }));
    const confirm = await screen.findByRole("dialog", { name: "Approve this agent?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Approve" }));
    expect(await within(confirm).findByText(/no free agent seat/)).toBeInTheDocument();
  });

  it("decided by someone else meanwhile: says so", async () => {
    mockTeam({ applications: [APPLICANT], decide: () => apiError(409, "applications.not_pending", "This application has already been decided.") });
    page();
    await openTab("Applications (1)");
    fireEvent.click(await screen.findByRole("button", { name: "Approve" }));
    const confirm = await screen.findByRole("dialog", { name: "Approve this agent?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Approve" }));
    expect(await within(confirm).findByText(/Someone already decided this application/)).toBeInTheDocument();
  });

  it("nothing waiting: plain tab label and an empty state", async () => {
    mockTeam();
    page();
    await openTab("Applications");
    expect(await screen.findByText("No applications waiting")).toBeInTheDocument();
  });
});

