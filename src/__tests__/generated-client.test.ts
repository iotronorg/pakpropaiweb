/**
 * FE-FOUND-012: generated calls go through the shared Axios instance (base URL, org header,
 * request id) and the schema's `/api/v1` prefix is not doubled.
 */
import { http, HttpResponse } from "msw";
import { setActiveOrganization } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { apiRequest } from "@/lib/api/generated-client";
import { leadsRetrieve } from "@/lib/api/generated/endpoints/leads/leads";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID } from "@/test/fixtures";

setupMswServer();
afterEach(() => setActiveOrganization(null));

it("calls the API once, without a doubled prefix, with the active organization and a request id", async () => {
  const seen: Array<{ url: string; org: string | null; rid: string | null }> = [];
  server.use(
    http.get(apiUrl("/leads/l1/"), ({ request }) => {
      seen.push({ url: request.url, org: request.headers.get("X-Organization-ID"), rid: request.headers.get("X-Request-ID") });
      return HttpResponse.json({ id: "l1", organization_id: TEST_ORG_ID });
    }),
  );
  setActiveOrganization(TEST_ORG_ID);
  const lead = await leadsRetrieve("l1");
  expect(lead).toMatchObject({ id: "l1", organization_id: TEST_ORG_ID });
  expect(seen).toHaveLength(1);
  expect(seen[0]!.url).toBe(apiUrl("/leads/l1/"));
  expect(seen[0]!.org).toBe(TEST_ORG_ID);
  expect(seen[0]!.rid).toBeTruthy();
});

it("only strips a leading /api/v1 segment and lets a call override the organization", async () => {
  let org: string | null = null;
  server.use(http.get(apiUrl("/api/v1x/"), ({ request }) => ((org = request.headers.get("X-Organization-ID")), HttpResponse.json({ ok: true }))));
  setActiveOrganization(TEST_ORG_ID);
  await expect(apiRequest({ url: "/api/v1x/", method: "GET" }, { headers: { "X-Organization-ID": "other" } })).resolves.toEqual({ ok: true });
  expect(org).toBe("other");
});

it("errors arrive as the shared ApiError kinds", async () => {
  server.use(http.get(apiUrl("/leads/gone/"), () => apiError(404, "not_found", "Not found.")));
  const error = await leadsRetrieve("gone").catch((e: unknown) => e);
  expect(toApiError(error).kind).toBe("not_found");
});
