/**
 * FE-ADMIN-003 organizations and agent approval (SCR-ADM-006…009): filters in the URL and server pages,
 * writes only for `admin.orgs.write` / `admin.agents.approve`, suspend and verify confirmed, feature
 * switches on the organization's config, approve/reject with the reason sent, no national ID shown.
 * FE-ADMIN-010: members, ownership transfer to an org admin, Companies House check for GB agents.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { AgentDetailPage, AgentsPage, OrganizationDetailPage, OrganizationsPage } from "@/features/admin";
import { agentFilterQuery, orgFilterQuery, readAgentFilters, readOrgFilters } from "@/features/admin/orgs-api";
import type { PlatformRole } from "@/lib/session/types";
import { makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();

const mockReplace = jest.fn();
let mockSearch = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => "/admin/x",
  useSearchParams: () => new URLSearchParams(mockSearch),
  notFound: jest.fn(),
}));

beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = "";
  // Defaults for the members list and the agent's organization; tests override them.
  server.use(
    http.get(apiUrl("/organizations/:id/members/"), () => HttpResponse.json(page([]))),
    http.get(apiUrl("/organizations/o1/"), () => HttpResponse.json(org())),
  );
});

const staff = (role: PlatformRole) => makeSession({ account: "admin", platformRole: role });
const page = <T,>(results: T[], count = results.length) => ({ count, next: null, previous: null, results });

const org = (over: Record<string, unknown> = {}) => ({
  id: "o1", name: "Acme Realty", slug: "acme", org_type: "agency", plan: "professional", country: "PK", city: "Lahore",
  phone: "+923001110000", email: "hi@acme.test", website: "", is_active: true, is_verified: false, admin_phone: "+923001110001",
  admin_user: "u1", admin_name: "Owner One", address: "", license_number: "", agent_count: 4, lead_count: 30, property_count: 12,
  created_at: "2026-11-01T10:00:00Z", updated_at: "2026-11-01T10:00:00Z", ...over,
});

const member = (over: Record<string, unknown> = {}) => ({
  id: "11", user_id: "u1", user_phone: "+923001110001", user_name: "Owner One", role: "owner", employment_type: "internal",
  is_active: true, joined_at: "2026-11-01T10:00:00Z", agent_id: null, ...over,
});

const agent = (over: Record<string, unknown> = {}) => ({
  id: 7, name: "Sara Agent", phone: "+923001234567", agent_type: "agency", employment_type: "internal", license_number: "LIC-9",
  national_id_number: "35202-1234567-1", tax_id_number: "NTN-555", registration_status: "pending", rejection_reason: "",
  organization: "o1", organization_name: "Acme Realty", cities: ["Lahore"], areas: ["DHA Phase 5"], specializations: [],
  total_leads: 0, total_listings: 0, closed_deals: 0, user_phone: "+923001234567", user_email: null, joined_at: "2026-12-06T10:00:00Z",
  updated_at: "2026-12-06T10:00:00Z", ...over,
});

describe("helpers", () => {
  it("reads and writes the filters", () => {
    expect(readOrgFilters(new URLSearchParams("q=ac&status=suspended&page=2"))).toEqual({ q: "ac", status: "suspended", page: 2 });
    expect(readOrgFilters(new URLSearchParams("status=x"))).toEqual({ q: "", status: "", page: 1 });
    expect(orgFilterQuery({ q: "", status: "active", page: 3 })).toBe("?status=active&page=3");
    expect(readAgentFilters(new URLSearchParams(""))).toEqual({ status: "pending", page: 1 });
    expect(readAgentFilters(new URLSearchParams("status=bogus"))).toEqual({ status: "pending", page: 1 });
    expect(agentFilterQuery({ status: "all", page: 1 })).toBe("?status=all");
    expect(agentFilterQuery({ status: "pending", page: 2 })).toBe("?page=2");
  });
});

describe("organizations", () => {
  it("lists with type, plan and status; search and status go to the backend; filters to the URL", async () => {
    const seen: string[] = [];
    server.use(
      http.get(apiUrl("/organizations/"), ({ request }) => {
        seen.push(new URL(request.url).search);
        return HttpResponse.json(page([org(), org({ id: "o2", name: "Old Homes", is_active: false, is_verified: true })], 41));
      }),
    );
    mockSearch = "q=ho&status=suspended&page=2";
    const { container } = renderWithProviders(<OrganizationsPage />, { session: staff("support_admin") });
    const [link] = await screen.findAllByRole("link", { name: /Acme Realty/ });
    expect(link).toHaveAttribute("href", "/admin/organizations/o1");
    expect(screen.getAllByText("Professional").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Suspended").length).toBeGreaterThan(0);
    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
    expect(seen).toEqual(["?page=2&search=ho&is_active=false"]);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(mockReplace).toHaveBeenCalledWith("/admin/x?q=ho&status=suspended&page=3");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("support admins read only: no actions, no feature switches asked for", async () => {
    let configAsked = false;
    server.use(
      http.get(apiUrl("/organizations/o1/"), () => HttpResponse.json(org())),
      http.get(apiUrl("/organizations/o1/config/"), () => ((configAsked = true), HttpResponse.json({}))),
    );
    const { container } = renderWithProviders(<OrganizationDetailPage id="o1" />, { session: staff("support_admin") });
    expect(await screen.findByRole("heading", { name: "Acme Realty" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Owner One/ })).toHaveAttribute("href", "/admin/users/u1");
    expect(screen.getByText("30")).toBeInTheDocument();
    for (const name of ["Edit", "Suspend", "Mark verified"]) expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    expect(configAsked).toBe(false);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("ops admins suspend with a reason, mark verified, and edit the profile", async () => {
    let current = org();
    let patched: FormData | null = null;
    let suspendBody: unknown;
    server.use(
      http.get(apiUrl("/organizations/o1/"), () => HttpResponse.json(current)),
      http.get(apiUrl("/organizations/o1/config/"), () => HttpResponse.json({ features: {}, overrides: [], allowed_keys: [], platform_only_keys: [] })),
      http.post(apiUrl("/organizations/o1/suspend/"), async ({ request }) => {
        suspendBody = await request.json();
        return HttpResponse.json((current = org({ is_active: false })));
      }),
      http.patch(apiUrl("/organizations/o1/"), async ({ request }) => {
        patched = await request.formData();
        current = { ...current, ...Object.fromEntries(patched.entries()), is_verified: patched.get("is_verified") === "true" || current.is_verified };
        return HttpResponse.json(current);
      }),
    );
    renderWithProviders(<OrganizationDetailPage id="o1" />, { session: staff("ops_admin") });
    fireEvent.click(await screen.findByRole("button", { name: "Suspend" }));
    const dialog = await screen.findByRole("dialog", { name: "Suspend Acme Realty?" });
    expect(dialog).toHaveTextContent(/campaign links and API keys stop working/);
    fireEvent.click(within(dialog).getByRole("button", { name: "Suspend" }));
    expect(await within(dialog).findByText("Give a reason.")).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: "Fraud complaints" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Suspend" }));
    expect(await screen.findByText("This organization is suspended")).toBeInTheDocument();
    expect(suspendBody).toEqual({ reason: "Fraud complaints" });
    expect(screen.getByRole("button", { name: "Reactivate" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mark verified" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Mark verified" }));
    await waitFor(() => expect(patched?.get("is_verified")).toBe("true"));

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    const edit = await screen.findByRole("dialog", { name: "Edit profile" });
    fireEvent.change(within(edit).getByLabelText(/^Name/), { target: { value: "  " } });
    fireEvent.click(within(edit).getByRole("button", { name: "Save" }));
    expect(await within(edit).findByText("Enter a name.")).toBeInTheDocument();
    fireEvent.change(within(edit).getByLabelText(/^Name/), { target: { value: "Acme Realty Lahore" } });
    fireEvent.change(within(edit).getByLabelText("City"), { target: { value: "Lahore" } });
    fireEvent.click(within(edit).getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("heading", { name: "Acme Realty Lahore" })).toBeInTheDocument();
    expect([...(patched as unknown as FormData).keys()]).toEqual(["name"]);
  });

  it("feature switches: changed on this organization's config; platform-only ones can't be switched on", async () => {
    const calls: string[] = [];
    let config = {
      features: { feature_scam_check: true, feature_deal_lock: false },
      overrides: ["feature_scam_check"],
      allowed_keys: ["feature_scam_check", "feature_deal_lock"],
      platform_only_keys: ["feature_deal_lock"],
    };
    server.use(
      http.get(apiUrl("/organizations/o1/"), () => HttpResponse.json(org())),
      http.get(apiUrl("/organizations/o1/config/"), () => HttpResponse.json(config)),
      http.patch(apiUrl("/organizations/o1/config/"), async ({ request }) => {
        calls.push(`PATCH ${JSON.stringify(await request.json())}`);
        config = { ...config, features: { ...config.features, feature_scam_check: false } };
        return HttpResponse.json({ features: config.features });
      }),
      http.delete(apiUrl("/organizations/o1/config/feature_scam_check/"), () => {
        calls.push("DELETE feature_scam_check");
        return HttpResponse.json({ detail: "reset" });
      }),
    );
    renderWithProviders(<OrganizationDetailPage id="o1" />, { session: staff("super_admin") });
    const scam = await screen.findByRole("switch", { name: /Scam check/ });
    expect(screen.getByText("Set for this organization")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: /Deal lock/ })).toBeDisabled();
    fireEvent.click(scam);
    await waitFor(() => expect(calls).toContain('PATCH {"feature_scam_check":false}'));
    fireEvent.click(await screen.findByRole("button", { name: "Use RealTron's default for Scam check" }));
    await waitFor(() => expect(calls).toContain("DELETE feature_scam_check"));
  });

  it("a missing organization says so", async () => {
    server.use(http.get(apiUrl("/organizations/gone/"), () => apiError(404, "not_found", "Not found.")));
    renderWithProviders(<OrganizationDetailPage id="gone" />, { session: staff("super_admin") });
    expect(await screen.findByRole("heading", { name: "Organization not found" })).toBeInTheDocument();
  });
});

describe("agents", () => {
  it("waiting applications by default; ops admins approve after confirming", async () => {
    const seen: string[] = [];
    let approved = false;
    server.use(
      http.get(apiUrl("/agents/"), ({ request }) => {
        seen.push(new URL(request.url).search);
        return HttpResponse.json(page(approved ? [] : [agent()]));
      }),
      http.post(apiUrl("/agents/7/approve/"), () => ((approved = true), HttpResponse.json({ detail: "Agent approved successfully.", personal_organization_id: null }))),
    );
    const { container } = renderWithProviders(<AgentsPage />, { session: staff("ops_admin") });
    expect((await screen.findAllByRole("link", { name: /Sara Agent/ }))[0]).toHaveAttribute("href", "/admin/agents/7");
    expect(seen[0]).toBe("?page=1&status=pending");
    expect(screen.queryByText(/35202/)).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getAllByRole("button", { name: "Approve Sara Agent" })[0]);
    const dialog = await screen.findByRole("dialog", { name: "Approve Sara Agent?" });
    expect(dialog).toHaveTextContent("They join Acme Realty as an agent");
    fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Sara Agent is approved.");
    expect(await screen.findByText("No applications are waiting.")).toBeInTheDocument();
  });

  it("reject needs a reason, which is sent to the applicant", async () => {
    let body: unknown;
    server.use(
      http.get(apiUrl("/agents/"), () => HttpResponse.json(page([agent()]))),
      http.post(apiUrl("/agents/7/reject/"), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ detail: "Agent application rejected." });
      }),
    );
    renderWithProviders(<AgentsPage />, { session: staff("super_admin") });
    fireEvent.click((await screen.findAllByRole("button", { name: "Reject Sara Agent" }))[0]);
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Sent to the applicant");
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));
    expect(await within(dialog).findByText("Give a reason.")).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: " Licence number not found " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));
    await waitFor(() => expect(body).toEqual({ rejection_reason: "Licence number not found" }));
  });

  it("support admins see the queue without decisions; the status filter goes to the URL", async () => {
    server.use(http.get(apiUrl("/agents/"), () => HttpResponse.json(page([agent()]))));
    renderWithProviders(<AgentsPage />, { session: staff("support_admin") });
    await screen.findAllByRole("link", { name: /Sara Agent/ });
    expect(screen.queryByRole("button", { name: /Approve/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("combobox", { name: "Show" }));
    fireEvent.click(await screen.findByRole("option", { name: "All agents" }));
    expect(mockReplace).toHaveBeenCalledWith("/admin/x?status=all");
  });

  it("agent page: profile without national ID; approved shows lead figures; rejected shows the reason", async () => {
    server.use(
      http.get(apiUrl("/agents/7/"), () => HttpResponse.json(agent({ registration_status: "approved" }))),
      http.get(apiUrl("/agents/7/stats/"), () =>
        HttpResponse.json({ agent_id: 7, name: "Sara Agent", availability_status: "available", total_leads: 12, closed_leads: 5, won_leads: 3, conversion_rate: 25, closed_deals: 1, avg_response_time_hours: 1.25, rating: 4.5, is_verified: true, by_status: {}, by_source: {} }),
      ),
      http.get(apiUrl("/agents/8/"), () => HttpResponse.json(agent({ id: 8, registration_status: "rejected", rejection_reason: "Licence expired" }))),
    );
    const { container, unmount } = renderWithProviders(<AgentDetailPage id={7} />, { session: staff("ops_admin") });
    expect(await screen.findByRole("heading", { name: "Sara Agent" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Acme Realty" })).toHaveAttribute("href", "/admin/organizations/o1");
    expect(await screen.findByText("12")).toBeInTheDocument();
    expect(screen.getByText("25 %")).toBeInTheDocument();
    // Won, not closed (5 closed of which 3 won): the figure beside conversion (UX-AUD-082).
    expect(screen.getByText("Leads won").nextElementSibling).toHaveTextContent("3");
    expect(screen.queryByText(/35202|NTN-555/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Approve/ })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    unmount();
    renderWithProviders(<AgentDetailPage id={8} />, { session: staff("ops_admin") });
    expect(await screen.findByText("Reason given: Licence expired")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Approve Sara Agent" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reject Sara Agent" })).not.toBeInTheDocument();
  });
});

describe("members and ownership (FE-ADMIN-010)", () => {
  const members = [
    member(),
    member({ id: "12", user_id: "u2", user_name: "Ayesha Admin", role: "org_admin", user_phone: null }),
    member({ id: "13", user_id: "u3", user_name: "Bilal Agent", role: "agent", employment_type: "freelance", agent_id: "7" }),
    member({ id: "14", user_id: "u4", user_name: "Old Admin", role: "org_admin", is_active: false }),
  ];

  it("support admins see the members without a transfer action", async () => {
    server.use(http.get(apiUrl("/organizations/o1/members/"), () => HttpResponse.json(page(members))));
    const { container } = renderWithProviders(<OrganizationDetailPage id="o1" />, { session: staff("support_admin") });
    expect(await screen.findByRole("heading", { name: "Members" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Ayesha Admin" })).toHaveAttribute("href", "/admin/users/u2");
    expect(screen.getByText("Agent · Freelancer · joined 1 Nov 2026")).toBeInTheDocument();
    expect(screen.getByText("Inactive")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Make owner:/ })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("ops admins make an active org admin the owner after confirming; refusals stay in the dialog", async () => {
    let body: unknown;
    let refuse = true;
    let owner = "Owner One";
    server.use(
      http.get(apiUrl("/organizations/o1/"), () => HttpResponse.json(org({ admin_name: owner }))),
      http.get(apiUrl("/organizations/o1/config/"), () => HttpResponse.json({ features: {}, overrides: [], allowed_keys: [], platform_only_keys: [] })),
      http.get(apiUrl("/organizations/o1/members/"), () => HttpResponse.json(page(members))),
      http.post(apiUrl("/organizations/o1/ownership/transfer/"), async ({ request }) => {
        body = await request.json();
        if (refuse) return apiError(400, "invalid", "The target account must be an organization (developer) account to own an organization.");
        owner = "Ayesha Admin";
        return HttpResponse.json({ organization_id: "o1", owner: { id: 12, role: "owner" } });
      }),
    );
    renderWithProviders(<OrganizationDetailPage id="o1" />, { session: staff("ops_admin") });
    // only the active org admin can receive ownership
    const buttons = await screen.findAllByRole("button", { name: /^Make owner:/ });
    expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual(["Make owner: Ayesha Admin"]);

    fireEvent.click(buttons[0]);
    const dialog = await screen.findByRole("dialog", { name: "Make Ayesha Admin the owner of Acme Realty?" });
    expect(dialog).toHaveTextContent(/current owner stays as an admin/);
    fireEvent.click(within(dialog).getByRole("button", { name: "Make owner" }));
    expect(await within(dialog).findByText(/must be an organization \(developer\) account/)).toBeInTheDocument();
    expect(body).toEqual({ membership_id: 12 });

    refuse = false;
    fireEvent.click(within(dialog).getByRole("button", { name: "Make owner" }));
    expect(await screen.findByText("Ayesha Admin is now the owner.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    // the owner row is read again from the organization
    await waitFor(() => expect(screen.getAllByRole("link", { name: /^Ayesha Admin/ }).map((a) => a.getAttribute("href"))).toContain("/admin/users/u1"));
  });
});

describe("Companies House check (FE-ADMIN-010)", () => {
  it("is offered for agents of GB organizations; sends the agent; shows each answer", async () => {
    const bodies: unknown[] = [];
    let answer: () => Response = () => HttpResponse.json({ companies_house_number: "SC123456", company_name: "Acme UK Ltd", is_active: true, verified: true, detail: "Verified" });
    server.use(
      http.get(apiUrl("/organizations/o1/"), () => HttpResponse.json(org({ country: "GB" }))),
      http.get(apiUrl("/agents/7/"), () => HttpResponse.json(agent())),
      http.post(apiUrl("/agents/verify-companies-house/"), async ({ request }) => {
        bodies.push(await request.json());
        return answer();
      }),
    );
    const { container } = renderWithProviders(<AgentDetailPage id={7} />, { session: staff("ops_admin") });
    const input = await screen.findByLabelText("Company number");
    fireEvent.change(input, { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByText(/6 to 10 letters and digits/)).toBeInTheDocument();
    expect(bodies).toHaveLength(0);

    fireEvent.change(input, { target: { value: " sc123456 " } });
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByText("Acme UK Ltd is an active UK company")).toBeInTheDocument();
    expect(bodies[0]).toEqual({ companies_house_number: "SC123456", agent_id: 7 });

    answer = () => HttpResponse.json({ companies_house_number: "SC123456", company_name: "Acme UK Ltd", is_active: false, verified: false, detail: "Not verified: company status is 'dissolved'." });
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByText(/company status is 'dissolved'/)).toBeInTheDocument();

    answer = () => apiError(502, "bad_gateway", "Companies House lookup failed. Try again later.");
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByText(/couldn't be reached/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("is not offered outside GB, nor to admins who can't decide applications", async () => {
    let orgAsked = 0;
    server.use(
      http.get(apiUrl("/agents/7/"), () => HttpResponse.json(agent())),
      http.get(apiUrl("/organizations/o1/"), () => ((orgAsked += 1), HttpResponse.json(org({ country: "PK" })))),
    );
    const { unmount } = renderWithProviders(<AgentDetailPage id={7} />, { session: staff("ops_admin") });
    expect(await screen.findByRole("heading", { name: "Sara Agent" })).toBeInTheDocument();
    await waitFor(() => expect(orgAsked).toBe(1));
    expect(screen.queryByLabelText("Company number")).not.toBeInTheDocument();
    unmount();
    renderWithProviders(<AgentDetailPage id={7} />, { session: staff("support_admin") });
    expect(await screen.findByRole("heading", { name: "Sara Agent" })).toBeInTheDocument();
    expect(orgAsked).toBe(1);
    expect(screen.queryByRole("heading", { name: "Companies House" })).not.toBeInTheDocument();
  });
});
