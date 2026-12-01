/**
 * Session bootstrap: fetchSession (bootstrap + adapter paths), useSession, signOut.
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
import { useAuthStore } from "@/store/auth";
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

  it("uses the FBG-001 bootstrap without extra calls", async () => {
    routes({ "/auth/me/": { id: "u1", role: "agent", memberships: [{ organization: { id: ORG, name: "Acme" }, role: "sales_manager" }] } });
    const s = await fetchSession();
    expect(s?.source).toBe("bootstrap");
    expect(s?.memberships[0]?.role).toBe("sales_manager");
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("composes a developer's owned orgs and agent profile", async () => {
    routes({
      "/auth/me/": { id: "u2", role: "developer" },
      "/organizations/": { count: 1, next: null, results: [{ id: ORG, name: "Acme", country: "PK", is_active: true }] },
      "/agents/me/": { id: 7, organization: ORG },
    });
    const s = await fetchSession();
    expect(s?.source).toBe("adapter");
    expect(s?.memberships).toHaveLength(1);
    expect(s?.memberships[0]?.role).toBe("owner");
    expect(s?.hasAgentProfile).toBe(true);
  });

  it("treats secondary-call failures as missing data", async () => {
    routes({ "/auth/me/": { id: "u3", role: "agent" }, "/agents/me/": httpError(500) });
    const s = await fetchSession();
    expect(s?.hasAgentProfile).toBe(false);
    expect(s?.memberships).toEqual([]);
  });

  it("makes no org/agent calls for clients and admins", async () => {
    routes({ "/auth/me/": { id: "u4", role: "client" } });
    await fetchSession();
    expect(get).toHaveBeenCalledTimes(1);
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
  it("clears cache, active org and legacy store even when logout fails", async () => {
    (logout as jest.Mock).mockRejectedValue(new Error("offline"));
    const client = new QueryClient();
    client.setQueryData(["org", ORG, "leads"], [{ id: 1 }]);
    setActiveOrganization(ORG);
    useAuthStore.getState().setAuth({ id: "u6" } as never);

    await signOut(client);

    expect(logout).toHaveBeenCalled();
    expect(client.getQueryData(["org", ORG, "leads"])).toBeUndefined();
    expect(getActiveOrganization()).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });
});
