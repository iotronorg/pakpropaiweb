/**
 * KI-FE-180: appealing a taken-down listing once (`POST moderation/appeals/`), from the workspace
 * listing page and the public listing's owner banner (banner case: public-listing.test.tsx).
 */
import { fireEvent, screen } from "@testing-library/react";
import { axe } from "jest-axe";
import { http, HttpResponse } from "msw";
import { AppealListing, appealError, MAX_APPEAL } from "@/features/listing-appeal/AppealListing";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();

const LISTING = "0f0e0d0c-0b0a-4908-8706-050403020100";
const session = makeSession({ role: "owner" });

async function openForm() {
  fireEvent.click(screen.getByRole("button", { name: "Appeal" }));
  return screen.findByRole("textbox", { name: /Why should it be reinstated/ });
}

describe("AppealListing", () => {
  it("needs a reason, sends it with the organization, then says it was sent; accessible", async () => {
    const seen: { body: unknown; org: string | null }[] = [];
    server.use(
      http.post(apiUrl("/moderation/appeals/"), async ({ request }) => {
        seen.push({ body: await request.json(), org: request.headers.get("X-Organization-ID") });
        return new HttpResponse(null, { status: 202 });
      }),
    );
    renderWithProviders(<AppealListing listingId={LISTING} orgId={TEST_ORG_ID} />, { session });
    const box = await openForm();
    expect(await axe(document.body)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: "Send appeal" }));
    expect(await screen.findByText("Write a reason.")).toBeInTheDocument();
    expect(seen).toHaveLength(0);
    fireEvent.change(box, { target: { value: "  Photos replaced with our own.  " } });
    fireEvent.click(screen.getByRole("button", { name: "Send appeal" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Appeal sent.");
    expect(seen).toEqual([{ body: { listing_id: LISTING, text: "Photos replaced with our own." }, org: TEST_ORG_ID }]);
    expect(screen.queryByRole("button", { name: "Appeal" })).not.toBeInTheDocument();
  });

  it("already appealed: says so and stops another send", async () => {
    server.use(http.post(apiUrl("/moderation/appeals/"), () => apiError(409, "moderation.appealed", "This suspension was already appealed.")));
    renderWithProviders(<AppealListing listingId={LISTING} orgId={null} />, { session });
    fireEvent.change(await openForm(), { target: { value: "Please check again." } });
    fireEvent.click(screen.getByRole("button", { name: "Send appeal" }));
    expect(await screen.findByText("This take-down was already appealed. A moderator will tell you the decision.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send appeal" })).toBeDisabled();
  });

  it("too long is refused before sending; errors map by code", async () => {
    renderWithProviders(<AppealListing listingId={LISTING} orgId={null} />, { session });
    fireEvent.change(await openForm(), { target: { value: "x".repeat(MAX_APPEAL + 1) } });
    fireEvent.click(screen.getByRole("button", { name: "Send appeal" }));
    expect(await screen.findByText(`Use at most ${MAX_APPEAL} characters.`)).toBeInTheDocument();
    const err = (status: number, code: string) => ({ isAxiosError: true, response: { status, data: { error_info: { status, code, message: "m" } } } });
    expect(appealError(err(409, "moderation.not_suspended"))).toBe("not_suspended");
  });
});
