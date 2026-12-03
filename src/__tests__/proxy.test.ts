/**
 * Edge proxy routing: legacy role areas unchanged; membership workspaces only
 * need a session cookie.
 */
import { NextRequest } from "next/server";
import { isWorkspacePath, proxy } from "@/proxy";

function request(path: string, cookies: Record<string, string> = {}) {
  const req = new NextRequest(new URL(path, "http://app.test"));
  for (const [k, v] of Object.entries(cookies)) req.cookies.set(k, v);
  return req;
}

const location = (res: Response) => res.headers.get("location");

describe("proxy", () => {
  it("lets signed-out people reset their password", () => {
    expect(location(proxy(request("/forgot-password")))).toBeNull();
  });

  it("opens the legal pages to everyone, signed in or not", () => {
    for (const path of ["/terms", "/privacy-policy"]) {
      expect(location(proxy(request(path)))).toBeNull();
      expect(location(proxy(request(path, { access_token: "t", user_role: "agent" })))).toBeNull();
    }
  });

  it("keeps legacy role routing", () => {
    expect(location(proxy(request("/", { access_token: "t", user_role: "agent" })))).toBe("http://app.test/w");
    expect(location(proxy(request("/", { access_token: "t", user_role: "developer" })))).toBe("http://app.test/w");
    expect(location(proxy(request("/", { access_token: "t", user_role: "admin" })))).toBe("http://app.test/admin");
    expect(location(proxy(request("/organization", { access_token: "t", user_role: "agent" })))).toBe("http://app.test/agent");
    expect(location(proxy(request("/agent/leads")))).toBe("http://app.test/login");
    expect(location(proxy(request("/agent/leads", { access_token: "t", user_role: "agent" })))).toBeNull();
  });

  it("lets any signed-in account reach workspaces regardless of account type", () => {
    const path = "/w/11111111-2222-4333-8444-555555555555/leads";
    expect(location(proxy(request(path, { access_token: "t", user_role: "agent" })))).toBeNull();
    expect(location(proxy(request(path, { access_token: "t", user_role: "client" })))).toBeNull();
    // only a refresh token left (access token expired): the client refreshes
    expect(location(proxy(request(path, { refresh_token: "r" })))).toBeNull();
    expect(location(proxy(request("/403", { access_token: "t" })))).toBeNull();
  });

  it("sends signed-out visitors to login with next", () => {
    const res = proxy(request("/w/me?tab=leads"));
    expect(location(res)).toBe(`http://app.test/login?next=${encodeURIComponent("/w/me?tab=leads")}`);
  });

  it("matches workspace paths exactly", () => {
    expect(isWorkspacePath("/w/me")).toBe(true);
    expect(isWorkspacePath("/403")).toBe(true);
    expect(isWorkspacePath("/w")).toBe(true);
    expect(isWorkspacePath("/4031")).toBe(false);
    expect(isWorkspacePath("/work")).toBe(false);
  });
});
