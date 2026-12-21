/**
 * Legacy screens still in use: lists the backend pages (KI-FE-093) and refused campaign actions (KI-FE-141).
 * The campaigns page now redirects members to /w (FE-CAMP-001); it stays only for an account without an organization.
 */
import { fireEvent, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import CampaignsPage from "@/app/organization/campaigns/page";
import { getLedger, getSyndicationListings } from "@/lib/api";
import { renderWithProviders } from "@/test/render";
import { makeSession } from "@/test/fixtures";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

// framer-motion's hover listener fails under jsdom + fixed-jsdom (two AbortSignals); the animation isn't under test.
jest.mock("framer-motion", () => {
  const plain = ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void }) => <div onClick={onClick}>{children}</div>;
  return { AnimatePresence: ({ children }: { children: React.ReactNode }) => children, motion: new Proxy({}, { get: () => plain }) };
});

jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn(), push: jest.fn() }) }));

setupMswServer();

describe("marketplace lists", () => {
  it("reads every page of a paged answer, and a plain array", async () => {
    server.use(
      http.get(apiUrl("/marketplace/listings/"), ({ request }) => {
        const page = new URL(request.url).searchParams.get("page") ?? "1";
        return HttpResponse.json({ count: 2, next: page === "1" ? apiUrl("/marketplace/listings/?page=2") : null, previous: null, results: [{ id: `S${page}` }] });
      }),
      http.get(apiUrl("/marketplace/ledger/"), () => HttpResponse.json([{ entry_id: "E1" }])),
    );
    expect((await getSyndicationListings()).map((l) => l.id)).toEqual(["S1", "S2"]);
    expect((await getLedger()).map((e) => e.entry_id)).toEqual(["E1"]);
  });
});

describe("campaigns", () => {
  it("a refused send says why", async () => {
    server.use(
      http.get(apiUrl("/campaigns/"), () =>
        HttpResponse.json({ count: 1, next: null, previous: null, results: [{ id: "C1", name: "May", status: "draft", audience_filter: "all", message_template: "Hi", created_at: "2026-12-01T10:00:00Z", sent_count: 0, failed_count: 0, recipient_count: 0 }] }),
      ),
      http.post(apiUrl("/campaigns/C1/send/"), () => apiError(409, "whatsapp.not_configured", "Connect your WhatsApp number first.")),
    );
    renderWithProviders(<CampaignsPage />, { session: makeSession({ account: "developer" }) });
    fireEvent.click(await screen.findByRole("button", { name: "Send Now" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Connect your WhatsApp number first.");
  });
});
