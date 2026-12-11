/**
 * FE-AI-006 Pending AI actions: the cards and the banner, against pakpropai@6b40a04 apps/ai/pending_views.py.
 */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { PendingActions, PendingActionsBanner } from "@/features/pending-actions";
import { promptParts } from "@/features/pending-actions/api";
import type { PendingAction } from "@/lib/api/generated/model/pendingAction";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, page, server, setupMswServer } from "@/test/server";

let pathname = "/w/x/leads";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), prefetch: jest.fn() }),
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(),
}));

setupMswServer();
afterEach(() => {
  pathname = "/w/x/leads";
  sessionStorage.clear();
});

const make = (over: Partial<PendingAction> = {}): PendingAction => ({
  id: "a1", tool: "book_viewing", side_effect: "contact_share", status: "pending", organization_id: null, question: "", summary: "",
  prompt: "Shall I book this viewing with *Crescent Homes*?\n\n🏠 Corner house\n📅 Sat 12 Dec, 15:00\n\nReply *YES* to confirm or *NO* to cancel.",
  created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 20 * 60_000).toISOString(), confirmed_at: null, resolved_at: null, ...over,
});

/** A backend holding these; a claimed or declined one leaves the list. Returns the calls made. */
function backend(list: PendingAction[], confirm?: (id: string, remove: () => void) => Response | Promise<Response>) {
  const calls: string[] = [];
  let open = list;
  const remove = (id: string) => void (open = open.filter((a) => a.id !== id));
  server.use(
    http.get(apiUrl("/pending-actions/"), () => HttpResponse.json(page(open))),
    http.post(apiUrl("/pending-actions/:id/:verb/"), ({ params }) => {
      const id = String(params.id);
      calls.push(`${params.verb} ${id}`);
      const a = open.find((x) => x.id === id)!;
      if (params.verb === "confirm" && confirm) return confirm(id, () => remove(id)) as never;
      remove(id);
      return params.verb === "confirm"
        ? HttpResponse.json({ action: { ...a, status: "executed" }, message: "✅ *Viewing booked.*" })
        : HttpResponse.json({ ...a, status: "declined" });
    }),
  );
  return calls;
}

const card = (name = "Book a viewing") => screen.findByRole("group", { name });

/** How the answer ended: the card's place takes the focus. */
const result = () => waitFor(() => {
  expect(document.activeElement).not.toBe(document.body);
  expect(document.activeElement).toHaveAttribute("tabindex", "-1");
  return document.activeElement as HTMLElement;
});

it("reads the question and what would be done, without WhatsApp's reply line", () => {
  expect(promptParts(make().prompt)).toEqual({ question: "Shall I book this viewing with *Crescent Homes*?", summary: "🏠 Corner house\n📅 Sat 12 Dec, 15:00" });
  // A description with blank lines stays whole; other endings are kept.
  expect(promptParts("Q?\n\na\n\nb\n\nReply soon.")).toEqual({ question: "Q?", summary: "a\n\nb\n\nReply soon." });
});

it("shows nothing when nothing waits", async () => {
  let asked = false;
  server.use(http.get(apiUrl("/pending-actions/"), () => ((asked = true), HttpResponse.json(page([])))));
  const { container } = renderWithProviders(<PendingActions />);
  await waitFor(() => expect(asked).toBe(true));
  expect(container.querySelector("section")).toBeNull();
});

it("shows what waits and, once confirmed, what came of it", async () => {
  const calls = backend([make()]);
  const { container } = renderWithProviders(<PendingActions />);
  const c = await card();
  expect(within(c).getByText("Shall I book this viewing with Crescent Homes?")).toBeInTheDocument();
  expect(within(c).getByText(/Corner house/)).toHaveTextContent("Sat 12 Dec, 15:00");
  expect(within(c).getByText("Expires in 20 minutes")).toBeInTheDocument();
  expect(c).not.toHaveTextContent("YES");
  expect(await axe(container)).toHaveNoViolations();
  fireEvent.click(within(c).getByRole("button", { name: "Confirm" }));
  const ended = await result();
  expect(ended).toHaveTextContent("Book a viewing: done");
  expect(ended).toHaveTextContent("Viewing booked.");
  expect(ended).toHaveFocus();
  expect(screen.queryByRole("button", { name: "Confirm" })).toBeNull();
  expect(calls).toEqual(["confirm a1"]);
  expect(await axe(container)).toHaveNoViolations();
});

it("uses the question and summary the backend sends, and says the organization to someone in two (s51, FBG-152)", async () => {
  backend([make({ organization_id: TEST_ORG_ID, question: "Book this viewing?", summary: "Corner house, Sat 15:00", prompt: "ignored" })]);
  const base = makeSession({ role: "agent" });
  const session = { ...base, memberships: [...base.memberships, { ...base.memberships[0], organization: { id: "o-2", name: "Other Realty" }, isPrimary: false }] };
  renderWithProviders(<PendingActions />, { session });
  const c = await card();
  expect(within(c).getByText("Book this viewing?")).toBeInTheDocument();
  expect(within(c).getByText("Corner house, Sat 15:00")).toBeInTheDocument();
  expect(within(c).getByText("For Acme Realty")).toBeInTheDocument();
  expect(within(c).getByText("Book this viewing?").closest("[lang]")).toHaveAttribute("lang", "en");
});

it("sends one confirmation however often it is pressed", async () => {
  let release = () => {};
  const calls = backend([make()], async (_id, remove) => {
    await new Promise<void>((r) => (release = r));
    remove();
    return HttpResponse.json({ action: make({ status: "executed" }), message: "Done." });
  });
  renderWithProviders(<PendingActions />);
  const c = await card();
  const confirm = within(c).getByRole("button", { name: "Confirm" });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  expect(within(c).getByRole("button", { name: "Decline" })).toBeDisabled();
  await waitFor(() => expect(calls).toHaveLength(1));
  await act(async () => release());
  await result();
  expect(calls).toEqual(["confirm a1"]);
});

it("declines one and leaves the other", async () => {
  const calls = backend([make(), make({ id: "a2", tool: "brand_new_tool" })]);
  renderWithProviders(<PendingActions />);
  fireEvent.click(within(await card()).getByRole("button", { name: "Decline" }));
  expect(await result()).toHaveTextContent("Book a viewing: declined, nothing was done");
  expect(await card("Assistant action")).toBeInTheDocument();
  expect(calls).toEqual(["decline a1"]);
});

it("says when the action ran and failed", async () => {
  backend([make()], (_id, remove) => {
    remove();
    return HttpResponse.json({ action: make({ status: "failed" }), message: "That time is not free." });
  });
  renderWithProviders(<PendingActions />);
  fireEvent.click(within(await card()).getByRole("button", { name: "Confirm" }));
  const ended = await result();
  expect(ended).toHaveTextContent("Book a viewing: not done");
  expect(ended).toHaveTextContent("That time is not free.");
});

it.each(["expired", "executed", "superseded"])("explains an action that is %s by now", async (status) => {
  backend([make()], (_id, remove) => {
    remove();
    return apiError(409, "action_not_pending", `This action is ${status}.`);
  });
  renderWithProviders(<PendingActions />);
  fireEvent.click(within(await card()).getByRole("button", { name: "Confirm" }));
  expect(await result()).toHaveTextContent("no longer waiting for an answer");
});

it("keeps the action while the assistant is paused", async () => {
  backend([make()], () => apiError(409, "action_not_pending", "This action is paused."));
  renderWithProviders(<PendingActions />);
  const c = await card();
  fireEvent.click(within(c).getByRole("button", { name: "Confirm" }));
  expect(await within(c).findByText(/assistant is paused/)).toBeInTheDocument();
  expect(within(c).getByRole("button", { name: "Confirm" })).toBeEnabled();
});

it("shows the backend's reason for refusing", async () => {
  backend([make()], () => apiError(403, "permission_denied", "Your account is suspended pending compliance review."));
  renderWithProviders(<PendingActions />);
  const c = await card();
  fireEvent.click(within(c).getByRole("button", { name: "Confirm" }));
  expect(await within(c).findByText("Your account is suspended pending compliance review.")).toBeInTheDocument();
});

it("after a broken connection, offers it again only if it never started", async () => {
  const calls = backend([make()], () => HttpResponse.error());
  const first = renderWithProviders(<PendingActions />);
  const c = await card();
  fireEvent.click(within(c).getByRole("button", { name: "Confirm" }));
  expect(await within(c).findByText("That didn't work. Try again.")).toBeInTheDocument();
  expect(calls).toHaveLength(1);
  first.unmount();

  backend([make()], (_id, remove) => {
    remove();
    return HttpResponse.error();
  });
  renderWithProviders(<PendingActions />);
  fireEvent.click(within(await card()).getByRole("button", { name: "Confirm" }));
  expect(await result()).toHaveTextContent("we couldn't see how it ended");
});

it("the banner leads to the cards, hides for now, and comes back for a new action", async () => {
  backend([make(), make({ id: "a2" })]);
  const first = renderWithProviders(<PendingActionsBanner href="/w/x/notifications" />);
  const banner = await screen.findByRole("region", { name: "AI assistant" });
  expect(banner).toHaveTextContent("waiting for your answer on 2 actions");
  expect(within(banner).getByRole("link", { name: "Review" })).toHaveAttribute("href", "/w/x/notifications");
  expect(await axe(first.container)).toHaveNoViolations();
  fireEvent.click(within(banner).getByRole("button", { name: "Hide for now" }));
  expect(screen.queryByRole("region")).toBeNull();
  first.unmount();

  backend([make({ id: "a3" }), make()]);
  renderWithProviders(<PendingActionsBanner href="/w/x/notifications" />);
  expect(await screen.findByRole("region", { name: "AI assistant" })).toBeInTheDocument();
});

it("the banner isn't shown on the page with the cards", async () => {
  pathname = "/w/x/notifications";
  backend([make()]);
  renderWithProviders(
    <>
      <PendingActionsBanner href="/w/x/notifications" />
      <PendingActions />
    </>,
  );
  await card();
  expect(screen.queryByRole("region", { name: "AI assistant" })).toBeNull();
});
