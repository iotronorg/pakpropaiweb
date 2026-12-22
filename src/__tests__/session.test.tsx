/**
 * Session bootstrap: fetchSession (FBG-001 bootstrap + agent probe), useSession, signOut.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from "axios";
import type { ReactNode } from "react";

jest.mock("@/lib/api", () => ({
  api: { get: jest.fn() },
  logout: jest.fn(),
}));

import { api, logout } from "@/lib/api";
import { getActiveOrganization, setActiveOrganization } from "@/lib/api/request-context";
import * as Sentry from "@sentry/nextjs";
import { fetchSession, signOut, useSession, SESSION_QUERY_KEY } from "@/lib/session/use-session";

const get = api.get as jest.Mock;
const ORG = "11111111-2222-4333-8444-555555555555";

function httpError(status: number) {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError("fail", "ERR", config, {}, { status, statusText: "", data: {}, headers: {}, config });
}

function routes(map: Record<string, unknown | Error>) {
  get.mockImplementation(async (url: string) => {
    const value = map[url];
    if (value === undefined) throw httpError(404);
    if (value instanceof Error) throw value;
    return { data: value };
  });
}

afterEach(() => {
  get.mockReset();
  (logout as jest.Mock).mockReset();
});

describe("fetchSession", () => {
  it("returns null when signed out", async () => {
    routes({ "/auth/me/": httpError(401) });
    await expect(fetchSession()).resolves.toBeNull();
  });

  it("rethrows other failures", async () => {
    routes({ "/auth/me/": httpError(500) });
    await expect(fetchSession()).rejects.toBeInstanceOf(AxiosError);
  });

  it("maps the FBG-001 bootstrap; clients make one call", async () => {
    routes({ "/auth/me/": { id: "u1", role: "client", memberships: [{ organization_id: ORG, organization_name: "Acme", role: "sales_manager", is_primary: true }] } });
    const s = await fetchSession();
    expect(s?.memberships[0]).toMatchObject({ role: "sales_manager", organization: { id: ORG, name: "Acme" } });
    expect(s?.hasAgentProfile).toBe(false);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("probes agents/me/ for agent and developer accounts", async () => {
    routes({
      "/auth/me/": { id: "u2", role: "developer", memberships: [{ organization_id: ORG, organization_name: "Acme", role: "owner" }] },
      "/agents/me/": { id: 7, organization: ORG },
    });
    const s = await fetchSession();
    expect(s?.memberships[0]?.role).toBe("owner");
    expect(s?.hasAgentProfile).toBe(true);
    expect(get).toHaveBeenCalledWith("/agents/me/");
  });

  it.each([
    ["agent", 500, true], // QA-FE-008: a server fault says nothing about the profile
    ["agent", 429, true],
    ["agent", 404, false],
    ["agent", 403, false],
    ["developer", 500, false],
  ])("agent probe of a %s account answered %i: profile %s", async (role, status, profile) => {
    routes({ "/auth/me/": { id: "u3", role, memberships: [] }, "/agents/me/": httpError(status) });
    const s = await fetchSession();
    expect(s?.hasAgentProfile).toBe(profile);
    expect(s?.memberships).toEqual([]);
  });

  it("never calls the removed adapter sources", async () => {
    routes({ "/auth/me/": { id: "u4", role: "developer", memberships: [] }, "/agents/me/": httpError(404) });
    await fetchSession();
    expect(get).not.toHaveBeenCalledWith("/organizations/");
  });
});

describe("useSession", () => {
  it("caches the session under ['session']", async () => {
    routes({ "/auth/me/": { id: "u5", role: "client" } });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.user.accountType).toBe("client");
    expect(client.getQueryData(SESSION_QUERY_KEY)).toBe(result.current.data);
  });
});

describe("signOut", () => {
  it("clears cache, active org and telemetry user even when logout fails", async () => {
    (logout as jest.Mock).mockRejectedValue(new Error("offline"));
    const client = new QueryClient();
    client.setQueryData(["org", ORG, "leads"], [{ id: 1 }]);
    setActiveOrganization(ORG);

    await signOut(client);

    expect(logout).toHaveBeenCalled();
    expect(client.getQueryData(["org", ORG, "leads"])).toBeUndefined();
    expect(getActiveOrganization()).toBeNull();
    expect(Sentry.setUser).toHaveBeenLastCalledWith(null);
  });
});
