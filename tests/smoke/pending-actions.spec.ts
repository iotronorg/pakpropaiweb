/**
 * Smoke: pending AI actions (FE-AI-006) — the workspace banner leads to the card, which is confirmed; a consumer
 * declines one on their home.
 */
import { expect, test, type Page } from "@playwright/test";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

const action = () => ({
  id: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", tool: "create_enquiry", side_effect: "contact_share", status: "pending",
  prompt: "Shall I send this enquiry to Crescent Homes?\n\n🏠 Corner house — DHA 5, Lahore (RT-1001)\n💬 Is it still available?\nYour name and phone number will be shared.\n\nReply *YES* to confirm or *NO* to cancel.",
  created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 25 * 60_000).toISOString(), confirmed_at: null, resolved_at: null,
});

/** Over the mocks: the list loses the action once it is answered. */
async function serve(page: Page) {
  let open = [action()];
  const calls: string[] = [];
  await page.route(/\/api\/v1\/pending-actions\//, (route) => {
    const verb = /\/(confirm|decline)\/$/.exec(new URL(route.request().url()).pathname)?.[1];
    if (!verb) return route.fulfill({ json: { count: open.length, next: null, previous: null, results: open } });
    calls.push(verb);
    const a = { ...open[0]!, status: verb === "confirm" ? "executed" : "declined" };
    open = [];
    return route.fulfill({ json: verb === "confirm" ? { action: a, message: "Your enquiry was sent." } : a });
  });
  return calls;
}

test("the banner leads to what the assistant waits for, and it is confirmed", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page);
  const calls = await serve(page);
  await page.goto(`/w/${ORG_ID}/tasks`);
  const banner = page.getByRole("region", { name: msg(info, "pendingActions.banner.label") });
  await expect(banner).toBeVisible();
  await expectNoHorizontalScroll(page);
  await banner.getByRole("link").click();
  await expect(page).toHaveURL(/\/notifications$/);
  const card = page.getByRole("group", { name: msg(info, "pendingActions.tool.create_enquiry") });
  await expect(card).toContainText("RT-1001");
  await expect(card).not.toContainText("YES");
  await expect(banner).toBeHidden();
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);
  await expectAccessible(page);
  await card.getByRole("button", { name: msg(info, "pendingActions.confirm") }).click();
  await expect(page.getByText("Your enquiry was sent.")).toBeVisible();
  await expect(card).toBeHidden();
  expect(calls).toEqual(["confirm"]);
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});

test("a consumer declines one on their home", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, { role: null, account: "client" });
  const calls = await serve(page);
  await page.goto("/client");
  await page.getByRole("button", { name: msg(info, "pendingActions.decline") }).click();
  await expect(page.getByText(msg(info, "pendingActions.outcome.declined"))).toBeVisible();
  expect(calls).toEqual(["decline"]);
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});
