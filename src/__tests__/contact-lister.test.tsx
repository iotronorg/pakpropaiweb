/**
 * FE-PUB-005 "Message the lister" on the public listing page: session read only when opened, inline
 * sign-in when signed out, validation and consent, the request (body + Idempotency-Key, one key per
 * distinct body), the conversation opened, and every refusal in words.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ContactLister } from "@/features/public-listing/ContactLister";
import { makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();

const push = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: jest.fn(), prefetch: jest.fn() }),
  usePathname: () => "/listings/flat-in-dha",
  useSearchParams: () => new URLSearchParams(),
}));
afterEach(() => push.mockReset());

const LISTING = "aaaaaaaa-1111-4222-8333-444444444444";
const thread = (id = "t1") => ({ id, side: "user", kind: "organization", status: "open", listing: LISTING, subject: "Flat", requirement: {}, preferred_channel: "in_app", counterpart: { name: null, phone: null }, unread: false, sharing: true, contacts_shared: false, blocked: false, created_at: "2026-12-09T10:00:00Z", last_message_at: "2026-12-09T10:00:00Z", organization_id: null });

function open(session = makeSession({ account: "client" })) {
  const view = renderWithProviders(<ContactLister listingId={LISTING} title="Flat in DHA" lister="Acme Realty" primary />, { session });
  fireEvent.click(screen.getByRole("button", { name: "Message the lister" }));
  return { ...view, dialog: screen.getByRole("dialog", { name: "Message the lister" }) };
}

describe("ContactLister", () => {
  it("asks nothing until opened; signed out, signs in inline without a second page heading", async () => {
    let asked = 0;
    server.use(http.get(apiUrl("/auth/me/"), () => ((asked += 1), apiError(401, "not_authenticated", "Not signed in."))));
    renderWithProviders(<ContactLister listingId={LISTING} title="Flat in DHA" lister="Acme Realty" primary={false} />);
    expect(asked).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Message the lister" }));
    const dialog = screen.getByRole("dialog", { name: "Message the lister" });
    expect(dialog).toHaveTextContent("Sent to Acme Realty.");
    expect(await within(dialog).findByRole("button", { name: "Send code" })).toBeInTheDocument();
    expect(asked).toBeGreaterThan(0);
    expect(within(dialog).queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
  });

  it("checks the message and the consent, sends with an Idempotency-Key and opens the conversation", async () => {
    const calls: { body: unknown; key: string | null }[] = [];
    server.use(
      http.post(apiUrl("/enquiries/"), async ({ request }) => {
        calls.push({ body: await request.json(), key: request.headers.get("Idempotency-Key") });
        return HttpResponse.json(thread("t-42"), { status: 201 });
      }),
    );
    const { dialog, container } = open();
    const box = within(dialog).getByLabelText(/Your message/);
    expect(box).toHaveValue("Hello, I'm interested in “Flat in DHA”. Is it still available?");
    fireEvent.change(box, { target: { value: "   " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send message" }));
    expect(await within(dialog).findByText("Write a message.")).toBeInTheDocument();
    expect(within(dialog).getByText(/Tick the box to send/)).toBeInTheDocument();
    expect(calls).toHaveLength(0);
    expect(await axe(container.ownerDocument.body)).toHaveNoViolations();

    fireEvent.change(box, { target: { value: " Is parking included? " } });
    fireEvent.click(within(dialog).getByRole("radio", { name: "WhatsApp" }));
    fireEvent.click(within(dialog).getByRole("checkbox", { name: /shared with the lister/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Send message" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/threads/t-42"));
    expect(calls[0].body).toEqual({ listing_id: LISTING, message: "Is parking included?", contact_consent: true, preferred_channel: "whatsapp" });
    expect(calls[0].key).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("retries the same message with the same key, a changed one with a new key; short-term limit says so", async () => {
    const keys: (string | null)[] = [];
    server.use(
      http.post(apiUrl("/enquiries/"), ({ request }) => {
        keys.push(request.headers.get("Idempotency-Key"));
        return keys.length < 3 ? apiError(429, "throttled", "Request was throttled.") : HttpResponse.json(thread(), { status: 200 });
      }),
    );
    const { dialog } = open();
    fireEvent.click(within(dialog).getByRole("checkbox"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Send message" }));
    expect(await within(dialog).findByText(/a lot of messages in a short time/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Send message" }));
    await waitFor(() => expect(keys).toHaveLength(2));
    expect(keys[1]).toBe(keys[0]);
    fireEvent.change(within(dialog).getByLabelText(/Your message/), { target: { value: "Still available?" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send message" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/threads/t1"));
    expect(keys[2]).not.toBe(keys[0]);
  });

  it.each([
    [409, "enquiry.own_listing", "This is your listing."],
    [409, "enquiry.blocked_by_you", "You blocked this lister."],
    [409, "enquiry.lister_unavailable", "isn't taking messages right now"],
    [403, "enquiry.blocked", "Your account can't send messages"],
    [404, "not_found", "no longer available"],
    [429, "enquiry.limit", "today's limit"],
  ])("refusal %s %s is explained", async (status, code, text) => {
    server.use(http.post(apiUrl("/enquiries/"), () => apiError(status, code, "Refused.")));
    const { dialog } = open();
    fireEvent.click(within(dialog).getByRole("checkbox"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Send message" }));
    expect(await within(dialog).findByText(new RegExp(text))).toBeInTheDocument();
    // final refusals leave nothing to retry; the daily limit keeps the form
    expect(within(dialog).queryByRole("button", { name: "Send message" }) !== null).toBe(code === "enquiry.limit");
  });

  it("shows the backend's reason under the message", async () => {
    server.use(
      http.post(apiUrl("/enquiries/"), () =>
        HttpResponse.json({ detail: "Invalid.", error_info: { status: 400, code: "validation_error", message: "Invalid.", fields: { message: ["Ensure this field has no more than 2000 characters."] } } }, { status: 400 }),
      ),
    );
    const { dialog } = open();
    fireEvent.click(within(dialog).getByRole("checkbox"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Send message" }));
    expect(await within(dialog).findByText("Ensure this field has no more than 2000 characters.")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});
