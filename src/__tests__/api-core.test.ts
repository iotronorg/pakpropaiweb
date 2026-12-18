/**
 * lib/api core: error normalisation, pagination adapters, interceptor pipeline.
 */
import axios, { AxiosError, AxiosHeaders, type AxiosAdapter, type InternalAxiosRequestConfig } from "axios";
import { ApiError, applyFieldErrors, ownMessage, toApiError } from "@/lib/api/errors";
import { adaptCursor, adaptLimitOffset, adaptPageNumber } from "@/lib/api/pagination";
import { worksSignedOut } from "@/lib/session/signed-out-pages";
import { installInterceptors } from "@/lib/api/interceptors";
import { newIdempotencyKey, setActiveOrganization } from "@/lib/api/request-context";

function axiosError(status: number, data: unknown, headers: Record<string, string> = {}): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError("fail", "ERR_BAD_REQUEST", config, {}, {
    status,
    statusText: "",
    data,
    headers,
    config,
  });
}

describe("toApiError", () => {
  it("reads the ADR-017 envelope with field errors", () => {
    const e = toApiError(
      axiosError(400, {
        phone: ["This field is required."],
        error_info: { status: 400, code: "validation_error", message: "This field is required.", fields: { phone: ["This field is required."], address: { city: ["Unknown city."] } } },
        request_id: "abc12345",
      }),
    );
    expect(e).toBeInstanceOf(ApiError);
    expect(e.status).toBe(400);
    expect(e.kind).toBe("validation");
    expect(e.code).toBe("validation_error");
    expect(e.fieldError("phone")).toBe("This field is required.");
    expect(e.fields.address).toEqual(["Unknown city."]);
    expect(e.fields["address.city"]).toEqual(["Unknown city."]);
    expect(e.requestId).toBe("abc12345");
    expect(e.fieldCodes).toEqual({});
  });

  it("reads the field codes of backend session 51 (FBG-146)", () => {
    const e = toApiError(axiosError(400, { error_info: { status: 400, code: "validation_error", message: "x", fields: { phone: ["Required."] }, field_codes: { phone: "required", bad: 3 } } }));
    expect(e.fieldCodes).toEqual({ phone: "required" });
  });

  it("classifies feature_disabled separately from forbidden", () => {
    expect(toApiError(axiosError(403, { error_info: { code: "feature_disabled", message: "Off" } })).kind).toBe("feature_disabled");
    expect(toApiError(axiosError(403, { error_info: { code: "permission_denied", message: "No" } })).kind).toBe("forbidden");
  });

  it("reads a bare {detail, code} answer's code, the envelope's code first (FBG-110)", () => {
    const bare = toApiError(axiosError(400, { detail: "At most 6 words.", code: "blacklist.too_many_words" }));
    expect(bare.code).toBe("blacklist.too_many_words");
    expect(bare.message).toBe("At most 6 words.");
    expect(toApiError(axiosError(400, { code: "outer", error_info: { code: "inner" } })).code).toBe("inner");
    // A field called "code" with field errors is not a code.
    expect(toApiError(axiosError(400, { code: ["Invalid."] })).code).toBe("http_400");
  });

  it("falls back to legacy detail/error keys and the X-Request-ID header", () => {
    const e = toApiError(axiosError(409, { error: "Slot taken" }, { "x-request-id": "hdr12345" }));
    expect(e.kind).toBe("conflict");
    expect(e.message).toBe("Slot taken");
    expect(e.code).toBe("http_409");
    expect(e.requestId).toBe("hdr12345");
  });

  it("parses Retry-After on 429", () => {
    const e = toApiError(axiosError(429, { error_info: { code: "throttled", message: "Slow down" } }, { "retry-after": "30" }));
    expect(e.kind).toBe("throttled");
    expect(e.retryAfterSeconds).toBe(30);
  });

  it("treats a missing response as a network error", () => {
    const err = new AxiosError("Network Error", "ERR_NETWORK", { headers: new AxiosHeaders() } as InternalAxiosRequestConfig);
    const e = toApiError(err);
    expect(e.status).toBe(0);
    expect(e.kind).toBe("network");
  });

  it("hides server text for 5xx and wraps plain errors", () => {
    expect(ownMessage(axiosError(500, { error_info: { code: "server_error", message: "Traceback…" } }))).toBeNull();
    expect(toApiError(new Error("boom")).message).toBe("boom");
    // a thrown client-side Error is not a network failure
    expect(toApiError(new Error("boom")).kind).toBe("unknown");
    expect(ownMessage(new Error("Owner cannot be removed"))).toBe("Owner cannot be removed");
  });

  it("applies known field errors to a form and returns the rest", () => {
    const setError = jest.fn();
    const rest = applyFieldErrors(
      axiosError(400, { error_info: { code: "validation_error", message: "x", fields: { phone: ["Bad phone"], other: ["Other problem"] } } }),
      setError,
      ["phone", "name"] as const,
      () => "no fields",
    );
    expect(setError).toHaveBeenCalledWith("phone", { type: "server", message: "Bad phone" });
    expect(rest).toEqual(["Other problem"]);
  });
});

describe("pagination adapters", () => {
  it("page-number style", () => {
    const p = adaptPageNumber({ count: 45, next: "http://api/x/?page=3", previous: null, results: [1, 2] });
    expect(p).toEqual({ items: [1, 2], total: 45, nextPage: 3, hasMore: true });
    expect(adaptPageNumber({ count: 2, next: null, results: [1, 2] }).hasMore).toBe(false);
    expect(adaptPageNumber([1, 2, 3])).toMatchObject({ items: [1, 2, 3], hasMore: false });
  });

  it("limit/offset style", () => {
    expect(adaptLimitOffset({ count: 25, results: Array(10).fill(0) }, 10, 10)).toMatchObject({ total: 25, nextOffset: 20, hasMore: true });
    expect(adaptLimitOffset({ count: 25, results: Array(5).fill(0) }, 10, 20)).toMatchObject({ nextOffset: null, hasMore: false });
    expect(adaptLimitOffset({ results: Array(10).fill(0) }, 10, 0)).toMatchObject({ hasMore: true, nextOffset: 10 });
  });

  it("cursor style", () => {
    expect(adaptCursor({ results: ["a"], total: 9, next_cursor: "c2" })).toEqual({ items: ["a"], total: 9, nextCursor: "c2", hasMore: true });
    expect(adaptCursor({ results: [], next_cursor: null }).hasMore).toBe(false);
  });
});

describe("interceptor pipeline", () => {
  type Seen = { url?: string; headers: Record<string, unknown> };

  function makeClient(respond: (cfg: InternalAxiosRequestConfig, n: number) => { status: number; data?: unknown }, refresh = jest.fn().mockResolvedValue({})) {
    const seen: Seen[] = [];
    let n = 0;
    const adapter: AxiosAdapter = async (cfg) => {
      seen.push({ url: cfg.url, headers: AxiosHeaders.from(cfg.headers).toJSON() });
      const r = respond(cfg, n++);
      const response = { status: r.status, statusText: "", data: r.data ?? {}, headers: {}, config: cfg };
      if (r.status >= 400) throw new AxiosError("fail", "ERR_BAD_RESPONSE", cfg, {}, response);
      return response;
    };
    const client = axios.create({ adapter });
    const onSessionExpired = jest.fn();
    installInterceptors(client, { baseUrl: "http://api", refresh, onSessionExpired });
    return { client, seen, refresh, onSessionExpired };
  }

  afterEach(() => {
    setActiveOrganization(null);
    document.cookie = "csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
  });

  it("sets a request id, CSRF on mutations, and the active org header", async () => {
    document.cookie = "csrftoken=tok123";
    const orgId = "11111111-2222-4333-8444-555555555555";
    setActiveOrganization(orgId);
    const { client, seen } = makeClient(() => ({ status: 200 }));
    await client.get("/leads/");
    await client.post("/leads/", {});
    expect(seen[0]!.headers["X-Request-ID"]).toMatch(/^[A-Za-z0-9._-]{8,64}$/);
    expect(seen[0]!.headers["X-Organization-ID"]).toBe(orgId);
    expect(seen[0]!.headers["X-CSRFToken"]).toBeUndefined();
    expect(seen[1]!.headers["X-CSRFToken"]).toBe("tok123");
  });

  it("sends no org header outside an org workspace and rejects malformed ids", async () => {
    const { client, seen } = makeClient(() => ({ status: 200 }));
    await client.get("/auth/me/");
    expect(seen[0]!.headers["X-Organization-ID"]).toBeUndefined();
    expect(() => setActiveOrganization("not-a-uuid")).toThrow();
  });

  it("refreshes once for concurrent 401s and replays each request", async () => {
    let refreshed = false;
    const refresh = jest.fn().mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 5));
      refreshed = true;
    });
    const { client, seen } = makeClient(() => ({ status: refreshed ? 200 : 401 }), refresh);
    const results = await Promise.all([client.get("/a/"), client.get("/b/"), client.get("/c/")]);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(seen).toHaveLength(6);
  });

  it("does not refresh for credential endpoints and reports session expiry once refresh fails", async () => {
    const refresh = jest.fn().mockRejectedValue(new Error("expired"));
    const { client, onSessionExpired } = makeClient(() => ({ status: 401 }), refresh);
    await expect(client.post("/auth/login/", {})).rejects.toBeInstanceOf(AxiosError);
    expect(refresh).not.toHaveBeenCalled();
    await expect(client.get("/leads/")).rejects.toBeInstanceOf(AxiosError);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  describe("refresh lost to another tab (QA-BE-037)", () => {
    const superseded = () => new AxiosError("fail", "ERR_BAD_REQUEST", undefined, undefined, {
      status: 401, statusText: "", headers: {}, config: { headers: new AxiosHeaders() } as InternalAxiosRequestConfig,
      data: { error: "This refresh token was just replaced.", code: "auth.refresh_superseded" },
    });

    function setup(respond: (n: number) => number, refresh: jest.Mock) {
      const seen: string[] = [];
      let n = 0;
      const adapter: AxiosAdapter = async (cfg) => {
        seen.push(cfg.url ?? "");
        const status = respond(n++);
        const response = { status, statusText: "", data: {}, headers: {}, config: cfg };
        if (status >= 400) throw new AxiosError("fail", "ERR_BAD_RESPONSE", cfg, {}, response);
        return response;
      };
      const client = axios.create({ adapter });
      const onSessionExpired = jest.fn();
      const pause = jest.fn().mockResolvedValue(undefined);
      installInterceptors(client, { baseUrl: "http://api", refresh, onSessionExpired, pause });
      return { client, seen, onSessionExpired, pause };
    }

    it("replays after a pause and never ends the session", async () => {
      const refresh = jest.fn().mockRejectedValue(superseded());
      // 401 (cookie expired), then the replay finds the winner's cookie.
      const { client, seen, onSessionExpired, pause } = setup((n) => (n === 0 ? 401 : 200), refresh);
      await expect(client.get("/leads/")).resolves.toMatchObject({ status: 200 });
      expect(seen).toEqual(["/leads/", "/leads/"]);
      expect(pause).toHaveBeenCalledTimes(1);
      expect(onSessionExpired).not.toHaveBeenCalled();
    });

    it("refreshes once more when the replay still has the old cookie", async () => {
      const refresh = jest.fn().mockRejectedValueOnce(superseded()).mockResolvedValueOnce({});
      const { client, seen, onSessionExpired } = setup((n) => (n < 2 ? 401 : 200), refresh);
      await expect(client.get("/leads/")).resolves.toMatchObject({ status: 200 });
      expect(refresh).toHaveBeenCalledTimes(2);
      expect(seen).toHaveLength(3);
      expect(onSessionExpired).not.toHaveBeenCalled();
    });

    it("losing twice fails the request but does not end the session", async () => {
      const refresh = jest.fn().mockRejectedValue(superseded());
      const { client, onSessionExpired } = setup(() => 401, refresh);
      await expect(client.get("/leads/")).rejects.toBeInstanceOf(AxiosError);
      expect(refresh).toHaveBeenCalledTimes(2);
      expect(onSessionExpired).not.toHaveBeenCalled();
    });

    it("a plain refusal still ends the session", async () => {
      const refusal = superseded();
      (refusal.response!.data as { code: string }).code = "auth.refresh_invalid";
      const { client, onSessionExpired, pause } = setup(() => 401, jest.fn().mockRejectedValue(refusal));
      await expect(client.get("/leads/")).rejects.toBeInstanceOf(AxiosError);
      expect(onSessionExpired).toHaveBeenCalledTimes(1);
      expect(pause).not.toHaveBeenCalled();
    });
  });

  it("a one-page link session (401 link_scope) is not refreshed or ended", async () => {
    const refresh = jest.fn().mockResolvedValue({});
    const { client, onSessionExpired } = makeClient(() => ({ status: 401, data: { error_info: { status: 401, code: "link_scope", message: "x" } } }), refresh);
    await expect(client.get("/viewing-slots/")).rejects.toBeInstanceOf(AxiosError);
    expect(refresh).not.toHaveBeenCalled();
    expect(onSessionExpired).not.toHaveBeenCalled();
  });

  it("a deactivated account (401 user_inactive) goes to /suspended without a refresh", async () => {
    const refresh = jest.fn().mockResolvedValue({});
    const { client, onSessionExpired } = makeClient(
      // The body the backend sends (live, pakpropai@c045d69): simplejwt's code at the top, a generic envelope code.
      () => ({ status: 401, data: { detail: "User is inactive", code: "user_inactive", error_info: { status: 401, code: "authentication_failed", message: "User is inactive" } } }),
      refresh,
    );
    const onAccountInactive = jest.fn();
    // Same client, with the inactive handler injected.
    client.interceptors.response.clear();
    installInterceptors(client, { baseUrl: "http://api", refresh, onSessionExpired, onAccountInactive });
    await expect(client.get("/auth/me/")).rejects.toBeInstanceOf(AxiosError);
    expect(onAccountInactive).toHaveBeenCalledTimes(1);
    expect(refresh).not.toHaveBeenCalled();
    expect(onSessionExpired).not.toHaveBeenCalled();
    expect(worksSignedOut("/suspended", "")).toBe(true);
  });

  it("UX-AUD-088: while the page leaves for /suspended, the refused request waits instead of failing", async () => {
    const refresh = jest.fn().mockResolvedValue({});
    const { client, onSessionExpired } = makeClient(
      () => ({ status: 401, data: { detail: "User is inactive", code: "user_inactive" } }),
      refresh,
    );
    client.interceptors.response.clear();
    installInterceptors(client, { baseUrl: "http://api", refresh, onSessionExpired, onAccountInactive: () => "leaving" });
    const settled = jest.fn();
    void client.get("/auth/me/").then(settled, settled);
    await new Promise((r) => setTimeout(r, 20));
    // No rejection reaches the page guards, so none of them can start a sign-in redirect.
    expect(settled).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("pages that work signed out don't send a failed session to sign-in", () => {
    expect(worksSignedOut("/l/abc", "")).toBe(true);
    expect(worksSignedOut("/listings/corner-rt-1", "")).toBe(true);
    expect(worksSignedOut("/saved-searches/x", "?stop=tok")).toBe(true);
    expect(worksSignedOut("/saved-searches/x", "")).toBe(false);
    expect(worksSignedOut("/viewings/x", "")).toBe(true);
    expect(worksSignedOut("/threads/x", "")).toBe(true);
    expect(worksSignedOut("/compare", "?ids=a,b")).toBe(true);
    expect(worksSignedOut("/payments/return", "?status=success&deal_id=1")).toBe(true);
    expect(worksSignedOut("/client", "")).toBe(false);
    expect(worksSignedOut("/w/org/leads", "")).toBe(false);
  });

  describe("CSRF refusal (KI-FE-135)", () => {
    const CSRF_403 = { status: 403, data: { detail: "CSRF Failed: CSRF cookie not set.", error_info: { status: 403, code: "permission_denied", message: "x" } } };

    function csrfClient(respond: (n: number) => { status: number; data?: unknown }, fetchCsrf: jest.Mock) {
      const seen: Seen[] = [];
      let n = 0;
      const adapter: AxiosAdapter = async (cfg) => {
        seen.push({ url: cfg.url, headers: AxiosHeaders.from(cfg.headers).toJSON() });
        const r = respond(n++);
        const response = { status: r.status, statusText: "", data: r.data ?? {}, headers: {}, config: cfg };
        if (r.status >= 400) throw new AxiosError("fail", "ERR_BAD_RESPONSE", cfg, {}, response);
        return response;
      };
      const client = axios.create({ adapter });
      installInterceptors(client, { baseUrl: "http://api", refresh: jest.fn(), onSessionExpired: jest.fn(), fetchCsrf });
      return { client, seen };
    }

    it("fetches the cookie once and replays the write with the new token", async () => {
      const fetchCsrf = jest.fn().mockImplementation(async () => {
        document.cookie = "csrftoken=fresh456";
      });
      const { client, seen } = csrfClient((n) => (n === 0 ? CSRF_403 : { status: 200 }), fetchCsrf);
      const res = await client.patch("/organizations/me/", { name: "x" });
      expect(res.status).toBe(200);
      expect(fetchCsrf).toHaveBeenCalledTimes(1);
      expect(seen).toHaveLength(2);
      expect(seen[0]!.headers["X-CSRFToken"]).toBeUndefined();
      expect(seen[1]!.headers["X-CSRFToken"]).toBe("fresh456");
      expect(seen[1]!.headers["X-Request-ID"]).not.toBe(seen[0]!.headers["X-Request-ID"]);
    });

    it("replays only once, and not when no cookie could be set", async () => {
      const always = jest.fn().mockImplementation(async () => {
        document.cookie = "csrftoken=still-bad";
      });
      const a = csrfClient(() => CSRF_403, always);
      await expect(a.client.post("/leads/", {})).rejects.toBeInstanceOf(AxiosError);
      expect(always).toHaveBeenCalledTimes(1);
      expect(a.seen).toHaveLength(2);

      document.cookie = "csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
      const throttled = jest.fn().mockRejectedValue(new AxiosError("429"));
      const b = csrfClient(() => CSRF_403, throttled);
      await expect(b.client.post("/leads/", {})).rejects.toBeInstanceOf(AxiosError);
      expect(b.seen).toHaveLength(1);
    });

    it("other 403s are answers, not retried", async () => {
      const fetchCsrf = jest.fn();
      const { client, seen } = csrfClient(() => ({ status: 403, data: { detail: "You do not have permission to perform this action." } }), fetchCsrf);
      await expect(client.post("/leads/", {})).rejects.toBeInstanceOf(AxiosError);
      expect(fetchCsrf).not.toHaveBeenCalled();
      expect(seen).toHaveLength(1);
    });
  });

  it("creates UUID idempotency keys", () => {
    expect(newIdempotencyKey()).toMatch(/^[0-9a-f-]{36}$/);
  });
});
