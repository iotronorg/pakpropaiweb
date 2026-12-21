/**
 * FE-FOUND-014: /w/[orgId] guard (MSW against the real API client) and proxy routing.
 */
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { getActiveOrganization } from "@/lib/api/request-context";
import { useCan } from "@/lib/permissions/react";
import { OrgWorkspaceGuard, isValidWorkspaceOrgId } from "@/features/workspace";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { OTHER_ORG_ID, TEST_ORG_ID } from "@/test/fixtures";

const replace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: jest.fn(), prefetch: jest.fn() }),
  usePathname: () => "/w/11111111-2222-4333-8444-555555555555/leads",
  useSearchParams: () => new URLSearchParams("stage=new"),
}));

setupMswServer();
afterEach(() => replace.mockReset());

/** `auth/me/` session bootstrap (FBG-001): flat membership rows. */
const developerMe = {
  id: "u1", name: "Owner", phone: "+923001234567", role: "developer",
  memberships: [{ id: 1, organization_id: TEST_ORG_ID, organization_name: "Acme Realty", market: "PK", role: "owner", is_primary: true }],
  active_organization_id: TEST_ORG_ID,
};

function asDeveloperOwner() {
  server.use(
    http.get(apiUrl("/auth/me/"), () => HttpResponse.json(developerMe)),
    http.get(apiUrl("/agents/me/"), () => apiError(404, "not_found", "Not found.")),
  );
}

/** A child that fetches on mount and records the org header the server saw. */
function OrgProbe() {
  const canConfigure = useCan("pipeline.configure");
  const { data } = useQuery({ queryKey: ["probe"], queryFn: () => api.get("/probe/").then((r) => r.data as { org: string | null }) });
  return (
    <div>
      <span>child-rendered</span>
      <span>{canConfigure ? "can-configure" : "cannot-configure"}</span>
      <span>header:{data ? String(data.org) : "pending"}</span>
    </div>
  );
}

describe("OrgWorkspaceGuard", () => {
  it("renders the workspace for a member and sends X-Organization-ID on child requests", async () => {
    asDeveloperOwner();
    server.use(http.get(apiUrl("/probe/"), ({ request }) => HttpResponse.json({ org: request.headers.get("X-Organization-ID") })));

    const { unmount } = renderWithProviders(
      <OrgWorkspaceGuard orgId={TEST_ORG_ID}>
        <OrgProbe />
      </OrgWorkspaceGuard>,
    );

    expect(await screen.findByText("child-rendered")).toBeInTheDocument();
    expect(screen.getByText("can-configure")).toBeInTheDocument();
    expect(await screen.findByText(`header:${TEST_ORG_ID}`)).toBeInTheDocument();
    expect(getActiveOrganization()).toBe(TEST_ORG_ID);

    unmount();
    expect(getActiveOrganization()).toBeNull();
  });

  it("shows no-access for an org the user is not a member of, without rendering children", async () => {
    asDeveloperOwner();
    const { container } = renderWithProviders(
      <OrgWorkspaceGuard orgId={OTHER_ORG_ID}>
        <OrgProbe />
      </OrgWorkspaceGuard>,
    );
    expect(await screen.findByRole("heading", { name: "No access to this workspace" })).toBeInTheDocument();
    expect(screen.queryByText("child-rendered")).toBeNull();
    expect(screen.getByRole("link", { name: /Acme Realty/ })).toHaveAttribute("href", `/w/${TEST_ORG_ID}`);
    expect(getActiveOrganization()).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("rejects malformed org ids", async () => {
    asDeveloperOwner();
    renderWithProviders(
      <OrgWorkspaceGuard orgId="not-an-org">
        <OrgProbe />
      </OrgWorkspaceGuard>,
    );
    expect(await screen.findByRole("heading", { name: "This link isn't valid" })).toBeInTheDocument();
    expect(isValidWorkspaceOrgId("me")).toBe(false); // no personal mode (UX-AUD-004)
    expect(isValidWorkspaceOrgId(TEST_ORG_ID)).toBe(true);
    expect(isValidWorkspaceOrgId("../admin")).toBe(false);
  });

  it("an organization missing from the bootstrap (e.g. suspended) shows no access", async () => {
    server.use(
      http.get(apiUrl("/auth/me/"), () => HttpResponse.json({ ...developerMe, memberships: [], active_organization_id: null })),
      http.get(apiUrl("/agents/me/"), () => apiError(404, "not_found", "Not found.")),
    );
    renderWithProviders(<OrgWorkspaceGuard orgId={TEST_ORG_ID}>child</OrgWorkspaceGuard>);
    expect(await screen.findByRole("heading", { name: "No access to this workspace" })).toBeInTheDocument();
    expect(screen.queryByText("child")).toBeNull();
  });

  it("redirects signed-out users to login with the current path as next", async () => {
    server.use(
      http.get(apiUrl("/auth/me/"), () => apiError(401, "not_authenticated", "Authentication credentials were not provided.")),
      http.post(apiUrl("/auth/token/refresh/"), () => apiError(401, "auth.refresh_invalid", "Invalid refresh token.")),
    );
    const spy = jest.spyOn(console, "error").mockImplementation(() => {}); // jsdom: navigation not implemented
    renderWithProviders(<OrgWorkspaceGuard orgId={TEST_ORG_ID}>child</OrgWorkspaceGuard>);
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(`/login?next=${encodeURIComponent(`/w/${TEST_ORG_ID}/leads?stage=new`)}`),
    );
    expect(screen.queryByText("child")).toBeNull();
    spy.mockRestore();
  });

  it("shows a retryable error when the session cannot load", async () => {
    server.use(http.get(apiUrl("/auth/me/"), () => apiError(503, "service_unavailable", "Down", undefined, "req-503")));
    renderWithProviders(<OrgWorkspaceGuard orgId={TEST_ORG_ID}>child</OrgWorkspaceGuard>);
    // useSession retries a failed load once (default 1 s delay) before showing the error
    expect(await screen.findByText("req-503", undefined, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});

describe("OrgWorkspaceGuard live updates (FE-FOUND-023, FBG-092)", () => {
  const realWs = globalThis.WebSocket;
  const urls: string[] = [];
  class RecordingSocket {
    readyState = 0;
    onopen = null;
    onclose = null;
    onerror = null;
    onmessage = null;
    constructor(url: string) {
      urls.push(url);
    }
    send() {}
    close() {
      this.readyState = 3;
    }
  }
  beforeEach(() => {
    urls.length = 0;
    process.env.NEXT_PUBLIC_REALTIME = "on";
    (globalThis as { WebSocket: unknown }).WebSocket = RecordingSocket;
  });
  afterEach(() => {
    process.env.NEXT_PUBLIC_REALTIME = "off";
    globalThis.WebSocket = realWs;
  });

  it("opens the room of a second, non-primary organization too", async () => {
    server.use(
      http.get(apiUrl("/auth/me/"), () =>
        HttpResponse.json({
          ...developerMe,
          memberships: [
            developerMe.memberships[0],
            { id: 2, organization_id: OTHER_ORG_ID, organization_name: "Second Realty", market: "AE", role: "org_admin", is_primary: false },
          ],
        }),
      ),
      http.get(apiUrl("/agents/me/"), () => apiError(404, "not_found", "Not found.")),
    );
    renderWithProviders(
      <OrgWorkspaceGuard orgId={OTHER_ORG_ID}>
        <span>child-rendered</span>
      </OrgWorkspaceGuard>,
    );
    expect(await screen.findByText("child-rendered")).toBeInTheDocument();
    await waitFor(() => expect(urls).toEqual([expect.stringMatching(new RegExp(`/ws/agent/org/${OTHER_ORG_ID}/$`))]));
  });
});
