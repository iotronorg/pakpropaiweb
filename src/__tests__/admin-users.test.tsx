/**
 * FE-ADMIN-002 users and platform admins (SCR-ADM-002…005): filters in the URL with paging here (the
 * backend answers every match), writes only for `admin.users.write`, reasons for deactivate and MFA
 * reset, platform roles for super admins, never on your own account, and refusals said in words.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { AdminsPage, UserDetailPage, UsersPage } from "@/features/admin";
import { pagesOf, readUserFilters, toE164, userFilterQuery, USERS_PAGE_SIZE, type UserList } from "@/features/admin/users-api";
import type { PlatformRole } from "@/lib/session/types";
import { makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();

const mockReplace = jest.fn();
const mockPush = jest.fn();
let mockSearch = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
  usePathname: () => "/admin/users",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

beforeEach(() => {
  mockReplace.mockReset();
  mockPush.mockReset();
  mockSearch = "";
});

const staff = (role: PlatformRole | null) => makeSession({ account: "admin", platformRole: role ?? undefined });

function user(i: number, over: Partial<UserList> = {}): UserList {
  return {
    id: `u${i}`,
    phone: `+9230000000${String(i).padStart(2, "0")}`,
    name: `Person ${i}`,
    email: null,
    role: "client",
    platform_role: null,
    is_active: true,
    mfa_enabled: false,
    date_joined: "2026-11-01T10:00:00Z",
    last_active: null,
    ...over,
  } as UserList;
}

function detail(over: Record<string, unknown> = {}) {
  return {
    ...user(7, { role: "agent", email: "p7@example.com", mfa_enabled: true }),
    is_phone_verified: true,
    memberships: [
      { id: 1, organization_id: "o1", organization_name: "Acme Realty", org_type: "agency", market: "PK", role: "agent", employment_type: "employee", is_primary: true, joined_at: "2026-11-02T10:00:00Z" },
    ],
    ...over,
  };
}

describe("helpers", () => {
  it("reads and writes filters, pages and filters by status here", () => {
    expect(readUserFilters(new URLSearchParams("q= 0300 &type=agent&status=inactive&page=3"))).toEqual({ q: "0300", type: "agent", status: "inactive", page: 3 });
    expect(readUserFilters(new URLSearchParams("type=root&status=x&page=-2"))).toEqual({ q: "", type: "", status: "", page: 1 });
    expect(userFilterQuery({ q: "ali", type: "", status: "active", page: 1 })).toBe("?q=ali&status=active");
    expect(pagesOf(60, USERS_PAGE_SIZE)).toBe(3);
    expect(pagesOf(0, USERS_PAGE_SIZE)).toBe(1);
  });

  it("phone numbers need their country code", () => {
    expect(toE164("+92 300 123-4567")).toBe("+923001234567");
    expect(toE164("0092 300 1234567")).toBe("+923001234567");
    expect(toE164("0300 1234567")).toBeNull();
    expect(toE164("+0123")).toBeNull();
  });
});

describe("users list", () => {
  it("lists accounts with type, role and status; filters go to the URL and the search to the backend", async () => {
    const seen: string[] = [];
    server.use(
      http.get(apiUrl("/auth/users/"), ({ request }) => {
        seen.push(new URL(request.url).search);
        return HttpResponse.json({ count: 3, results: [user(1), user(2, { role: "admin", platform_role: "ops_admin" }), user(3, { is_active: false })] });
      }),
    );
    mockSearch = "q=ali&type=admin";
    const { container } = renderWithProviders(<UsersPage />, { session: staff("support_admin") });
    const [link] = await screen.findAllByRole("link", { name: /Person 1/ });
    expect(link).toHaveAttribute("href", "/admin/users/u1");
    expect(screen.getAllByText("Operations admin").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Deactivated").length).toBeGreaterThan(0);
    expect(seen).toEqual(["?page=1&page_size=25&search=ali&role=admin"]);
    expect(screen.queryByRole("button", { name: "Create account" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("combobox", { name: "Status" }));
    fireEvent.click(await screen.findByRole("option", { name: "Deactivated" }));
    expect(mockReplace).toHaveBeenCalledWith("/admin/users?q=ali&type=admin&status=inactive");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("pages through more than one page (the backend pages, FBG-106)", async () => {
    const seen: string[] = [];
    server.use(
      http.get(apiUrl("/auth/users/"), ({ request }) => {
        seen.push(new URL(request.url).search);
        return HttpResponse.json({ count: 30, next: null, previous: null, results: Array.from({ length: 5 }, (_, i) => user(25 + i)) });
      }),
    );
    mockSearch = "page=2&status=inactive";
    renderWithProviders(<UsersPage />, { session: staff("super_admin") });
    expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Person 29/ }).length).toBeGreaterThan(0);
    expect(seen).toEqual(["?page=2&page_size=25&is_active=false"]);
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(mockReplace).toHaveBeenCalledWith("/admin/users?status=inactive");
  });

  it("ops admins create an account: country code required, taken number explained, then opened", async () => {
    let body: unknown;
    let taken = true;
    server.use(
      http.get(apiUrl("/auth/users/"), () => HttpResponse.json({ count: 0, results: [] })),
      http.post(apiUrl("/auth/users/"), async ({ request }) => {
        body = await request.json();
        if (taken) return apiError(400, "validation_error", "Invalid input.", { phone: ["user with this phone already exists."] });
        return HttpResponse.json(user(9, { role: "agent" }), { status: 201 });
      }),
    );
    renderWithProviders(<UsersPage />, { session: staff("ops_admin") });
    expect(await screen.findByText("No accounts yet.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Phone number/), { target: { value: "0300 1234567" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create account" }));
    expect(await within(dialog).findByText(/Enter the number with its country code/)).toBeInTheDocument();
    expect(body).toBeUndefined();
    fireEvent.change(within(dialog).getByLabelText(/Phone number/), { target: { value: "+92 300 1234567" } });
    fireEvent.change(within(dialog).getByLabelText("Name"), { target: { value: " Sara " } });
    fireEvent.click(within(dialog).getByRole("combobox", { name: "Account type" }));
    fireEvent.click(await screen.findByRole("option", { name: "Agent" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Create account" }));
    expect(await within(dialog).findByText("An account with this phone number already exists.")).toBeInTheDocument();
    expect(body).toEqual({ phone: "+923001234567", name: "Sara", email: "", role: "agent" });
    taken = false;
    fireEvent.click(within(dialog).getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/admin/users/u9"));
  });
});

describe("account", () => {
  it("shows profile, organizations and security without national ID; support admins can't act", async () => {
    server.use(http.get(apiUrl("/auth/users/u7/"), () => HttpResponse.json(detail({ cnic: "35202-1234567-1" }))));
    const { container } = renderWithProviders(<UserDetailPage id="u7" />, { session: staff("support_admin") });
    expect(await screen.findByRole("heading", { name: "Person 7" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Acme Realty" })).toHaveAttribute("href", "/admin/organizations/o1");
    expect(screen.getByText("Primary")).toBeInTheDocument();
    expect(screen.getByText("Two-step sign-in is on.")).toBeInTheDocument();
    expect(screen.queryByText(/35202/)).not.toBeInTheDocument();
    for (const name of ["Edit", "Deactivate", "Reset two-step sign-in", "Change role"]) expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("deactivate needs a reason, sends it, and the page shows the account as deactivated", async () => {
    let sent: unknown;
    server.use(
      http.get(apiUrl("/auth/users/u7/"), () => HttpResponse.json(detail())),
      http.post(apiUrl("/auth/users/u7/deactivate/"), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(detail({ is_active: false }));
      }),
    );
    renderWithProviders(<UserDetailPage id="u7" />, { session: staff("ops_admin") });
    fireEvent.click(await screen.findByRole("button", { name: "Deactivate" }));
    const dialog = await screen.findByRole("dialog", { name: "Deactivate Person 7?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Deactivate" }));
    expect(await within(dialog).findByText("Give a reason.")).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: " Fraud report #12 " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Deactivate" }));
    expect(await screen.findByText("This account is deactivated")).toBeInTheDocument();
    expect(sent).toEqual({ reason: "Fraud report #12" });
    expect(screen.getByRole("status")).toHaveTextContent("The account is deactivated");
    expect(screen.getByRole("button", { name: "Reactivate" })).toBeInTheDocument();
  });

  it("reactivates with a reason (reactivate/, FBG-107); MFA reset refusals are said in words", async () => {
    let sent: unknown;
    server.use(
      http.get(apiUrl("/auth/users/u7/"), () => HttpResponse.json(detail({ is_active: false }))),
      http.post(apiUrl("/auth/users/u7/reactivate/"), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(detail({ role: "agent", mfa_enabled: true }));
      }),
      http.post(apiUrl("/auth/users/u7/mfa-reset/"), () => apiError(409, "users.mfa_not_enabled", "MFA is not enabled.")),
    );
    renderWithProviders(<UserDetailPage id="u7" />, { session: staff("super_admin") });
    fireEvent.click(await screen.findByRole("button", { name: "Reactivate" }));
    const again = await screen.findByRole("dialog");
    fireEvent.change(within(again).getByLabelText(/Reason/), { target: { value: "Appeal accepted" } });
    fireEvent.click(within(again).getByRole("button", { name: "Reactivate" }));
    await waitFor(() => expect(sent).toEqual({ reason: "Appeal accepted" }));
    expect(await screen.findByText(/The account is active again/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reset two-step sign-in" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: "Lost phone, ID checked" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Reset two-step sign-in" }));
    expect(await within(dialog).findByText(/doesn't use two-step sign-in/)).toBeInTheDocument();
  });

  it("your own account offers no actions; a missing one says so", async () => {
    server.use(
      http.get(apiUrl("/auth/users/user-1/"), () => HttpResponse.json(detail({ id: "user-1", role: "admin", platform_role: "super_admin" }))),
      http.get(apiUrl("/auth/users/gone/"), () => apiError(404, "not_found", "Not found.")),
    );
    const { unmount } = renderWithProviders(<UserDetailPage id="user-1" />, { session: staff("super_admin") });
    expect(await screen.findByText(/This is your own account/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Deactivate" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Change role" })).not.toBeInTheDocument();
    unmount();
    renderWithProviders(<UserDetailPage id="gone" />, { session: staff("super_admin") });
    expect(await screen.findByRole("heading", { name: "Account not found" })).toBeInTheDocument();
  });
});

describe("platform admins", () => {
  it("lists admins (no-role first, with a warning) and changes a role with a reason", async () => {
    let sent: unknown;
    const seen: string[] = [];
    server.use(
      http.get(apiUrl("/auth/users/"), ({ request }) => {
        seen.push(new URL(request.url).search);
        return HttpResponse.json({
          count: 3,
          results: [
            user(1, { role: "admin", platform_role: "ops_admin", mfa_enabled: true }),
            user(2, { role: "admin", platform_role: null }),
            user(3, { id: "user-1", role: "admin", platform_role: "super_admin", name: "Me", mfa_enabled: true }),
          ],
        });
      }),
      http.patch(apiUrl("/auth/users/u1/platform-role/"), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(detail({ id: "u1", role: "admin", platform_role: "support_admin" }));
      }),
    );
    const { container } = renderWithProviders(<AdminsPage />, { session: staff("super_admin") });
    expect(await screen.findByText("1 admin account has no platform role")).toBeInTheDocument();
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Person 2");
    expect(within(items[2]).getByText("You")).toBeInTheDocument();
    expect(within(items[2]).queryByRole("button")).not.toBeInTheDocument();
    expect(seen).toEqual(["?page=1&page_size=100&role=admin"]);
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("button", { name: "Change role for Person 1" }));
    const dialog = await screen.findByRole("dialog", { name: "Platform role for Person 1" });
    fireEvent.click(within(dialog).getByRole("combobox", { name: "Platform role" }));
    fireEvent.click(await screen.findByRole("option", { name: "Support admin" }));
    expect(within(dialog).getByText(/signed out everywhere/)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: "Moved to support" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save role" }));
    expect(await screen.findByText("Role saved for Person 1.")).toBeInTheDocument();
    expect(sent).toEqual({ platform_role: "support_admin", reason: "Moved to support" });
  });
});
