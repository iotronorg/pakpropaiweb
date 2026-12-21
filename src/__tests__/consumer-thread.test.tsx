/**
 * FE-PUB-004: the consumer's enquiry thread (messages, warnings, photos, sharing, report, block, close),
 * the WhatsApp-code sign-in on link pages (SCR-PUB-016) and `/client` (SCR-AUTH-009).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { axe } from "jest-axe";
import { http, HttpResponse } from "msw";
import { ClientHome, ThreadEntry } from "@/features/consumer";
import { photoProblem, readRequirement, type Thread, type ThreadMessage } from "@/features/consumer/thread-api";
import { getMfaChallenge, clearMfaChallenge } from "@/lib/session/mfa-challenge";
import { SESSION_QUERY_KEY } from "@/lib/session/use-session";
import { loginDestination } from "@/lib/session/workspaces";
import { makeSession } from "@/test/fixtures";
import { createTestQueryClient, renderWithProviders } from "@/test/render";
import { apiError, apiUrl, page, server, setupMswServer } from "@/test/server";

setupMswServer();

const mockReplace = jest.fn();
const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush, prefetch: jest.fn() }),
  usePathname: () => "/threads/t",
  useSearchParams: () => new URLSearchParams(""),
}));
jest.mock("@/features/links", () => ({ LinkResolverPage: ({ id }: { id: string }) => <p>resolver {id}</p> }));

afterEach(() => {
  mockReplace.mockReset();
  mockPush.mockReset();
  clearMfaChallenge();
});

const ID = "7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const LISTING = "0f0e0d0c-0b0a-4908-8706-050403020100";
const client = makeSession({ account: "client" });

function thread(over: Partial<Thread> = {}): Thread {
  return {
    id: ID,
    side: "user",
    kind: "organization",
    status: "open",
    listing: LISTING,
    subject: "Corner house, DHA 5",
    requirement: {},
    preferred_channel: "in_app",
    counterpart: { name: "Acme Estates", phone: null },
    unread: false,
    sharing: true,
    contacts_shared: false,
    blocked: false,
    created_at: "2026-12-01T10:00:00Z",
    last_message_at: "2026-12-02T10:00:00Z",
    organization_id: null,
    ...over,
  } as Thread;
}

const msg = (id: string, side: "user" | "responder", body: string, over: Partial<ThreadMessage> = {}): ThreadMessage =>
  ({ id, side, body, attachments: [], warnings: [], created_at: "2026-12-02T10:00:00Z", ...over }) as ThreadMessage;

function serve(th: Thread | (() => Response), messages: ThreadMessage[] = []) {
  server.use(
    http.get(apiUrl(`/threads/${ID}/`), () => (typeof th === "function" ? th() : HttpResponse.json(th))),
    // Newest first, as the API answers.
    http.get(apiUrl(`/threads/${ID}/messages/`), () => HttpResponse.json([...messages].reverse())),
  );
}

function signedOut() {
  const qc = createTestQueryClient();
  qc.setQueryData(SESSION_QUERY_KEY, null);
  return qc;
}

describe("rules", () => {
  it("requirement threads: intent, city, details; anything else is none", () => {
    expect(readRequirement({ intent: "rent", city: "Lahore", details: "" })).toEqual({ intent: "rent", city: "Lahore", details: undefined });
    expect(readRequirement({})).toBeNull();
    expect(readRequirement(null)).toBeNull();
  });

  it("photos: JPEG, PNG or WebP up to 5 MB", () => {
    expect(photoProblem({ type: "image/jpeg", size: 1000 })).toBeNull();
    expect(photoProblem({ type: "image/gif", size: 1000 })).toBe("type");
    expect(photoProblem({ type: "image/png", size: 6 * 1024 * 1024 })).toBe("size");
  });

  it("a consumer with no organization lands on /client after sign-in", () => {
    expect(loginDestination(client, "/login")).toBe("/client");
    expect(loginDestination(client, "/login", "/threads/x")).toBe("/threads/x");
  });
});

describe("thread page", () => {
  it("shows the conversation oldest first, who is who, and warnings on the lister's messages; accessible", async () => {
    serve(thread(), [
      msg("m1", "user", "Is it still available?"),
      msg("m2", "responder", "Yes. Send the token by JazzCash", { warnings: ["payment_request"] }),
    ]);
    const { container } = renderWithProviders(<ThreadEntry id={ID} />, { session: client });
    expect(await screen.findByRole("heading", { level: 1, name: "Corner house, DHA 5" })).toBeInTheDocument();
    expect(screen.getByText("Acme Estates")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See the listing" })).toHaveAttribute("href", `/listings/${LISTING}`);
    const log = await screen.findByRole("log", { name: "Messages" });
    const items = within(log).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("You: Is it still available?");
    expect(items[1]).toHaveTextContent("Lister:");
    expect(items[1]).toHaveTextContent("Be careful with this message");
    expect(items[1]).toHaveTextContent(/Never pay a deposit/);
    expect(screen.getByText("You share your details. The lister hasn't shared theirs yet.")).toBeInTheDocument();
    expect(screen.getByText("Photos can be sent once you both share contact details.")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("an unread reply is marked read", async () => {
    let read = 0;
    serve(thread({ unread: true }), [msg("m1", "responder", "Hello")]);
    server.use(http.post(apiUrl(`/threads/${ID}/read/`), () => (read++, HttpResponse.json(thread()))));
    renderWithProviders(<ThreadEntry id={ID} />, { session: client });
    await waitFor(() => expect(read).toBe(1));
  });

  it("sends a message with an Idempotency-Key and clears the box; a closed thread says why", async () => {
    const posted: { body: unknown; key: string | null }[] = [];
    let closed = false;
    serve(thread(), []);
    server.use(
      http.post(apiUrl(`/threads/${ID}/messages/`), async ({ request }) => {
        posted.push({ body: await request.json(), key: request.headers.get("Idempotency-Key") });
        return closed ? apiError(409, "enquiry.closed", "This enquiry is closed.") : HttpResponse.json(msg("m9", "user", "Can I visit Saturday?"), { status: 201 });
      }),
    );
    renderWithProviders(<ThreadEntry id={ID} />, { session: client });
    const box = await screen.findByRole("textbox", { name: "Your message" });
    fireEvent.change(box, { target: { value: "  Can I visit Saturday?  " } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(posted).toHaveLength(1));
    expect(posted[0].body).toEqual({ body: "Can I visit Saturday?" });
    expect(posted[0].key).toBeTruthy();
    await waitFor(() => expect(box).toHaveValue(""));

    closed = true;
    fireEvent.change(box, { target: { value: "Hello?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("This enquiry was closed. Your message wasn't sent.")).toBeInTheDocument();
    expect(box).toHaveValue("Hello?");
    expect(posted[1].key).not.toBe(posted[0].key);
  });

  it("both sharing: the lister's number with call and WhatsApp; photos can be added", async () => {
    serve(thread({ contacts_shared: true, counterpart: { name: "Acme Estates", phone: "+92 300 7654321" } }), []);
    renderWithProviders(<ThreadEntry id={ID} />, { session: client });
    expect(await screen.findByText("+92 300 7654321")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", "https://wa.me/923007654321");
    expect(screen.getByRole("link", { name: "Call" })).toHaveAttribute("href", "tel:+923007654321");
    expect(screen.getByRole("button", { name: "Add photos" })).toBeEnabled();
  });

  it("a photo goes as multipart through the typed call, with the text and an Idempotency-Key (FBG-102)", async () => {
    let got: { type: string | null; key: string | null; body: FormDataEntryValue | null; files: number } | null = null;
    serve(thread({ contacts_shared: true, counterpart: { name: "Acme Estates", phone: "+92 300 7654321" } }), []);
    server.use(
      http.post(apiUrl(`/threads/${ID}/messages/`), async ({ request }) => {
        const type = request.headers.get("content-type");
        const form = await request.formData();
        got = { type, key: request.headers.get("Idempotency-Key"), body: form.get("body"), files: form.getAll("files").length }; // jsdom loses the file name on re-parsing
        return HttpResponse.json(msg("m9", "user", "Kitchen"), { status: 201 });
      }),
    );
    const { container } = renderWithProviders(<ThreadEntry id={ID} />, { session: client });
    await screen.findByRole("button", { name: "Add photos" });
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["x"], "kitchen.jpg", { type: "image/jpeg" })] } });
    fireEvent.change(screen.getByRole("textbox", { name: "Your message" }), { target: { value: "Kitchen" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(got).not.toBeNull());
    expect(got!.type).toMatch(/^multipart\/form-data/);
    expect(got!.key).toBeTruthy();
    expect(got!.body).toBe("Kitchen");
    expect(got!.files).toBe(1);
  });

  it("start sharing shows the consent text and posts share: true", async () => {
    const bodies: unknown[] = [];
    let sharing = false;
    serve(() => HttpResponse.json(thread({ sharing })), []);
    server.use(
      http.post(apiUrl(`/threads/${ID}/sharing/`), async ({ request }) => {
        bodies.push(await request.json());
        sharing = true;
        return HttpResponse.json(thread({ sharing }));
      }),
    );
    renderWithProviders(<ThreadEntry id={ID} />, { session: client });
    expect(await screen.findByText(/will be shared with the lister so they can answer you/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Share my details" }));
    await waitFor(() => expect(bodies).toEqual([{ share: true }]));
    expect(await screen.findByRole("button", { name: "Stop sharing" })).toBeInTheDocument();
  });

  it("report asks for a reason, then sends category and note", async () => {
    const reports: unknown[] = [];
    serve(thread(), []);
    server.use(http.post(apiUrl(`/threads/${ID}/report/`), async ({ request }) => (reports.push(await request.json()), new HttpResponse(null, { status: 202 }))));
    renderWithProviders(<ThreadEntry id={ID} />, { session: client });
    fireEvent.keyDown(await screen.findByRole("button", { name: "More actions" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Report" }));
    const dialog = await screen.findByRole("dialog", { name: "Report this conversation" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send report" }));
    expect(await within(dialog).findByText("Choose a reason.")).toBeInTheDocument();
    expect(reports).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole("combobox"));
    fireEvent.click(await screen.findByRole("option", { name: "Scam or fraud" }));
    fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "Asked for a token" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send report" }));
    await waitFor(() => expect(reports).toEqual([{ category: "fraud", text: "Asked for a token" }]));
    expect(await screen.findByText("Report sent. Thank you, a moderator will look at it.")).toBeInTheDocument();
  });

  it("block asks first, then the thread is closed and blocked; the platform team can't be blocked", async () => {
    let blocked = false;
    const current = () => thread(blocked ? { blocked: true, status: "closed", sharing: false } : {});
    serve(() => HttpResponse.json(current()), []);
    server.use(http.post(apiUrl(`/threads/${ID}/block/`), () => ((blocked = true), HttpResponse.json(current()))));
    const { unmount } = renderWithProviders(<ThreadEntry id={ID} />, { session: client });
    fireEvent.keyDown(await screen.findByRole("button", { name: "More actions" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Block lister" }));
    const dialog = await screen.findByRole("dialog", { name: "Block this lister?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Block" }));
    expect(await screen.findByText("Lister blocked. Your conversations with them are closed.")).toBeInTheDocument();
    expect(screen.getByText("You blocked this lister")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Your message" })).not.toBeInTheDocument();
    unmount();

    serve(thread({ kind: "platform", counterpart: { name: "RealTron", phone: null } }), []);
    renderWithProviders(<ThreadEntry id={ID} />, { session: client });
    fireEvent.keyDown(await screen.findByRole("button", { name: "More actions" }), { key: "Enter" });
    expect(await screen.findByRole("menuitem", { name: "Report" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Block lister" })).not.toBeInTheDocument();
  });

  it("a closed thread has no composer", async () => {
    serve(thread({ status: "closed" }), [msg("m1", "user", "Hi")]);
    renderWithProviders(<ThreadEntry id={ID} />, { session: client });
    expect(await screen.findByText("This enquiry is closed")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Your message" })).not.toBeInTheDocument();
  });

  it("a private owner answering an enquiry on their listing gets the page from their side (KI-FE-179); accessible", async () => {
    serve(thread({ side: "responder", kind: "owner", counterpart: { name: "", phone: null } as Thread["counterpart"], sharing: false }), [
      msg("m1", "user", "Is it still available? Call me on 0300 http://x.example", { warnings: ["external_link"] }),
      msg("m2", "responder", "Yes, it is."),
    ]);
    const { container } = renderWithProviders(<ThreadEntry id={ID} />, { session: client });
    expect(await screen.findByText("Enquiry about your listing")).toBeInTheDocument();
    expect(screen.getByText("The person who asked")).toBeInTheDocument();
    const log = await screen.findByRole("log", { name: "Messages" });
    expect(log).toHaveTextContent(/Enquirer: Be careful with this message.*You: Yes, it is\./);
    expect(screen.getByText("You don't share your details. The person who asked sees your messages only.")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Your message" })).toBeInTheDocument();
    expect(screen.queryByText(/lister/i)).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.keyDown(screen.getByRole("button", { name: "More actions" }), { key: "Enter" });
    expect(await screen.findByRole("menuitem", { name: "Block this person" })).toBeInTheDocument();
  });

  it("the responder side, or not a party: the professional link resolver", async () => {
    serve(thread({ side: "responder" }));
    const { unmount } = renderWithProviders(<ThreadEntry id={ID} />, { session: makeSession({ role: "agent" }) });
    expect(await screen.findByText(`resolver ${ID}`)).toBeInTheDocument();
    unmount();
    serve(() => apiError(404, "not_found", "Thread not found."));
    renderWithProviders(<ThreadEntry id={ID} />, { session: makeSession({ role: "agent" }) });
    expect(await screen.findByText(`resolver ${ID}`)).toBeInTheDocument();
  });
});

describe("link sign-in (SCR-PUB-016)", () => {
  const PHONE = "+923001234567";
  const ME = { id: "u-9", role: "client", phone: PHONE, name: "Hina", memberships: [] };

  it("signed out: a WhatsApp code signs in on the page, which then shows the thread; accessible", async () => {
    const sent: unknown[] = [];
    let signedIn = false;
    serve(thread(), [msg("m1", "responder", "Hello Hina")]);
    server.use(
      http.post(apiUrl("/auth/otp/send/"), async ({ request }) => (sent.push(await request.json()), HttpResponse.json({}))),
      http.post(apiUrl("/auth/otp/verify/"), () => ((signedIn = true), HttpResponse.json({ user: ME }))),
      http.get(apiUrl("/auth/me/"), () => (signedIn ? HttpResponse.json(ME) : apiError(401, "not_authenticated", "x"))),
    );
    const { container } = renderWithProviders(<ThreadEntry id={ID} />, { queryClient: signedOut() });
    expect(await screen.findByRole("heading", { name: "Sign in to see this page" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in with a password" })).toHaveAttribute("href", `/login?next=${encodeURIComponent("/threads/t")}`);
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.change(screen.getByLabelText(/WhatsApp number/), { target: { value: PHONE } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    fireEvent.change(await screen.findByLabelText(/6-digit code/), { target: { value: "123456" } });
    expect(sent).toEqual([{ phone: PHONE, purpose: "otp_login" }]);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Corner house, DHA 5" })).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("a two-step account continues at /login/mfa and comes back", async () => {
    serve(thread());
    server.use(
      http.post(apiUrl("/auth/otp/send/"), () => HttpResponse.json({})),
      http.post(apiUrl("/auth/otp/verify/"), () => HttpResponse.json({ mfa_required: true, mfa_token: "tok", methods: ["totp"] })),
    );
    renderWithProviders(<ThreadEntry id={ID} />, { queryClient: signedOut() });
    fireEvent.change(await screen.findByLabelText(/WhatsApp number/), { target: { value: PHONE } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    fireEvent.change(await screen.findByLabelText(/6-digit code/), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/login/mfa"));
    expect(getMfaChallenge()?.next).toBe("/threads/t");
  });
});

describe("/client (SCR-AUTH-009)", () => {
  it("lists upcoming viewings soonest first, each opening its page; none, no section (UX-AUD-105)", async () => {
    const at = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
    const viewing = (id: string, title: string, scheduled_at: string, status = "confirmed") => ({
      id, listing: LISTING, title, thread: null, agent_name: "Ayesha", scheduled_at, local_start: "", timezone: "Asia/Karachi",
      duration_minutes: 60, status, location: "", meeting_url: "", participants: [], created_at: at(-5),
    });
    server.use(
      http.get(apiUrl("/threads/"), () => HttpResponse.json(page([]))),
      // Latest first, as the API answers.
      http.get(apiUrl("/viewings/"), () =>
        HttpResponse.json(page([
          viewing("v3", "Plot, Bahria", at(5), "scheduled"),
          viewing("v4", "Cancelled flat", at(4), "cancelled"),
          viewing("v2", "Flat, Gulberg", at(2)),
          viewing("v1", "Old house", at(-3), "completed"),
        ])),
      ),
    );
    const { container, unmount } = renderWithProviders(<ClientHome />, { session: client });
    const section = await screen.findByRole("region", { name: "Your upcoming viewings" });
    const links = within(section).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/viewings/v2", "/viewings/v3"]);
    expect(links[0]).toHaveTextContent("Flat, Gulberg");
    expect(links[0]).toHaveTextContent("Confirmed");
    expect(links[1]).toHaveTextContent("Booked");
    expect(await axe(container)).toHaveNoViolations();
    unmount();

    server.use(http.get(apiUrl("/viewings/"), () => HttpResponse.json(page([viewing("v1", "Old house", at(-3), "completed")]))));
    renderWithProviders(<ClientHome />, { session: client });
    expect(await screen.findByText("No enquiries yet")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Your upcoming viewings" })).not.toBeInTheDocument();
  });

  it("points to WhatsApp, lists the person's enquiries and account links; accessible", async () => {
    server.use(
      http.get(apiUrl("/threads/"), ({ request }) =>
        new URL(request.url).searchParams.get("side") === "user"
          ? HttpResponse.json(page([thread({ unread: true }), thread({ id: "t2", subject: "Flat in Gulberg", status: "closed" })]))
          : HttpResponse.json(page([])),
      ),
    );
    const { container } = renderWithProviders(<ClientHome />, { session: client });
    expect(await screen.findByRole("heading", { name: "Your assistant is on WhatsApp" })).toBeInTheDocument();
    const link = await screen.findByRole("link", { name: /Corner house, DHA 5/ });
    expect(link).toHaveAttribute("href", `/threads/${ID}`);
    expect(link).toHaveTextContent("New reply");
    expect(screen.getByRole("link", { name: /Flat in Gulberg/ })).toHaveTextContent("Closed");
    expect(screen.getByRole("link", { name: /Privacy & data/ })).toHaveAttribute("href", "/account/privacy");
    expect(screen.getByRole("link", { name: /Notifications/ })).toHaveAttribute("href", "/account/notifications");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("a private owner also sees enquiries on their listings; a buyer with none doesn't see the section (KI-FE-179)", async () => {
    server.use(
      http.get(apiUrl("/threads/"), ({ request }) =>
        new URL(request.url).searchParams.get("side") === "responder"
          ? HttpResponse.json(page([thread({ id: "o1", side: "responder", kind: "owner", subject: "My flat, Bahria", counterpart: { name: "", phone: null } as Thread["counterpart"] })]))
          : HttpResponse.json(page([])),
      ),
    );
    const { container, unmount } = renderWithProviders(<ClientHome />, { session: client });
    expect(await screen.findByRole("heading", { name: "Enquiries on your listings" })).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /My flat, Bahria/ });
    expect(link).toHaveAttribute("href", "/threads/o1");
    expect(link).toHaveTextContent("The person who asked");
    expect(await axe(container)).toHaveNoViolations();
    unmount();

    server.use(http.get(apiUrl("/threads/"), () => HttpResponse.json(page([]))));
    renderWithProviders(<ClientHome />, { session: client });
    expect(await screen.findByText("No enquiries yet")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Enquiries on your listings" })).not.toBeInTheDocument();
  });

  it("an open invitation to join a team comes first, with Accept in place (UX-AUD-030)", async () => {
    const accepted: string[] = [];
    server.use(
      http.get(apiUrl("/threads/"), () => HttpResponse.json(page([]))),
      http.get(apiUrl("/organizations/invites/"), () =>
        HttpResponse.json(accepted.length ? [] : [{
          id: 5, organization_id: "e2e00000-0000-4000-8000-000000000001", organization_name: "Crescent Homes", invitee_phone: "+923001112233",
          invited_by_name: "Olivia", role: "agent", employment_type: "internal", status: "pending",
          created_at: "2026-12-17T08:00:00Z", expires_at: "2026-12-24T08:00:00Z", responded_at: null,
        }]),
      ),
      http.post(apiUrl("/organizations/invites/:id/accept/"), ({ params }) => {
        accepted.push(String(params.id));
        return HttpResponse.json({ invite: { id: 5, status: "accepted" }, membership: { id: "1" } });
      }),
      http.get(apiUrl("/auth/me/"), () => HttpResponse.json({ ...client, memberships: [] })),
    );
    const { container } = renderWithProviders(<ClientHome />, { session: client });
    const section = await screen.findByRole("region", { name: "Invitation to join a team" });
    expect(within(section).getByRole("heading", { name: "Crescent Homes" })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(within(section).getByRole("button", { name: "Accept" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/w/e2e00000-0000-4000-8000-000000000001"));
    expect(accepted).toEqual(["5"]);
  });

  it("no invitation: no invitation section", async () => {
    server.use(http.get(apiUrl("/threads/"), () => HttpResponse.json(page([]))), http.get(apiUrl("/organizations/invites/"), () => HttpResponse.json([])));
    renderWithProviders(<ClientHome />, { session: client });
    expect(await screen.findByText("No enquiries yet")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /Invitation/ })).not.toBeInTheDocument();
  });

  it("no enquiries yet: says where they will appear", async () => {
    server.use(http.get(apiUrl("/threads/"), () => HttpResponse.json(page([]))));
    renderWithProviders(<ClientHome />, { session: client });
    expect(await screen.findByText("No enquiries yet")).toBeInTheDocument();
  });

  it("someone with a workspace is sent there; signed out goes to sign-in", async () => {
    const member = makeSession({ role: "owner" });
    const { unmount } = renderWithProviders(<ClientHome />, { session: member });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(expect.stringMatching(/^\/w\//)));
    unmount();
    renderWithProviders(<ClientHome />, { queryClient: signedOut() });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/login?next=/client"));
  });
});
