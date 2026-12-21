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

  it("opens the user guides (/docs) to everyone, signed in or not (UX-DOC-002)", () => {
    for (const path of ["/docs", "/docs/agent-guide", "/docs/search-index", "/sitemap.xml", "/robots.txt", "/help-images/agent-home.png", "/help-images/ar/agent-home.png", "/opengraph-image"]) {
      expect(location(proxy(request(path)))).toBeNull();
      expect(location(proxy(request(path, { access_token: "t", user_role: "client" })))).toBeNull();
    }
  });

  it("opens public listing pages to everyone, any role", () => {
    const path = "/listings/corner-house-rt-lhr-2026-000000001";
    expect(location(proxy(request(path)))).toBeNull();
    for (const user_role of ["agent", "client", "admin", "developer"]) expect(location(proxy(request(path, { access_token: "t", user_role })))).toBeNull();
  });

  it("message links open signed out; a saved search needs sign-in unless it carries a stop token", () => {
    expect(location(proxy(request("/l/abc.def")))).toBeNull();
    expect(location(proxy(request("/saved-searches/7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f?stop=tok")))).toBeNull();
    expect(location(proxy(request("/saved-searches/7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f")))).toBe(
      "http://app.test/login?next=%2Fsaved-searches%2F7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f",
    );
    expect(location(proxy(request("/saved-searches/x", { access_token: "t", user_role: "client" })))).toBeNull();
    // A one-page link session has an access cookie but no role cookie.
    expect(location(proxy(request("/viewings/x", { access_token: "t" })))).toBeNull();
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

  it("backend links (FE-PUB-001): signed in → the resolver page whatever the account type; signed out → login with next", () => {
    for (const path of ["/leads/l1", "/leads/l1/tasks", "/appointments/7", "/inbox/whatsapp/s1"]) {
      expect(location(proxy(request(path, { access_token: "t", user_role: "agent" })))).toBeNull();
      expect(location(proxy(request(path, { access_token: "t", user_role: "developer" })))).toBeNull();
      expect(location(proxy(request(path, { refresh_token: "r" })))).toBeNull();
      expect(location(proxy(request(path)))).toBe(`http://app.test/login?next=${encodeURIComponent(path)}`);
    }
    // Only these shapes: a lookalike top-level path keeps the legacy rule.
    expect(isWorkspacePath("/leadsx/1")).toBe(false);
    expect(isWorkspacePath("/inbox")).toBe(false);
  });

  it("message-link pages and the comparison open signed out (FE-PUB-004): the page asks for the code itself", () => {
    for (const path of ["/viewings/7", "/viewings/7/feedback", "/threads/t1", "/compare"]) {
      expect(location(proxy(request(path)))).toBeNull();
      expect(location(proxy(request(path, { access_token: "t", user_role: "agent" })))).toBeNull();
      expect(location(proxy(request(path, { access_token: "t", user_role: "client" })))).toBeNull();
    }
  });

  it("/client needs a session cookie, whatever the account type (FE-PUB-004)", () => {
    expect(location(proxy(request("/client")))).toBe(`http://app.test/login?next=${encodeURIComponent("/client")}`);
    expect(location(proxy(request("/client", { access_token: "t", user_role: "client" })))).toBeNull();
    expect(isWorkspacePath("/clients")).toBe(false);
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

  it("admin console: a session cookie gets through (the console checks the role); signed out keeps next", () => {
    expect(isWorkspacePath("/admin")).toBe(true);
    expect(isWorkspacePath("/admin/organizations/abc")).toBe(true);
    expect(isWorkspacePath("/administrator")).toBe(false);
    expect(location(proxy(request("/admin/users", { access_token: "t", user_role: "agent" })))).toBeNull();
    expect(location(proxy(request("/admin/users?q=1")))).toBe(`http://app.test/login?next=${encodeURIComponent("/admin/users?q=1")}`);
    // A deactivated account's page opens without a session.
    expect(location(proxy(request("/suspended")))).toBeNull();
  });

  it("moderation: any account type with a session gets through; the layout checks the scope", () => {
    expect(isWorkspacePath("/moderation")).toBe(true);
    expect(isWorkspacePath("/moderation/items/abc")).toBe(true);
    expect(isWorkspacePath("/moderations")).toBe(false);
    expect(location(proxy(request("/moderation/items", { access_token: "t", user_role: "agent" })))).toBeNull();
    expect(location(proxy(request("/moderation?x=1")))).toBe(`http://app.test/login?next=${encodeURIComponent("/moderation?x=1")}`);
  });
});
