/**
 * Status-change actions for FE-PROP-006. Which targets exist is decided by the
 * backend (`GET transitions/` → `allowed`, pakpropai `lifecycle.allowed_targets`);
 * this only names them, orders them and marks the destructive ones.
 */

export type LifecycleAction =
  | "publish"
  | "reinstate"
  | "back_on_market"
  | "submit_review"
  | "under_offer"
  | "sold"
  | "let"
  | "to_draft"
  | "archive"
  | "suspend";

const ORDER: readonly string[] = ["published", "pending_review", "under_offer", "sold", "let", "draft", "archived", "suspended"];

/** Name of the action that moves a listing from `from` to `to` (or null for targets the UI never offers). */
export function actionFor(from: string, to: string): LifecycleAction | null {
  switch (to) {
    case "published":
      return from === "suspended" ? "reinstate" : from === "under_offer" ? "back_on_market" : "publish";
    case "pending_review":
      return "submit_review";
    case "under_offer":
      return "under_offer";
    case "sold":
      return "sold";
    case "let":
      return "let";
    case "draft":
      return "to_draft";
    case "archived":
      return "archive";
    case "suspended":
      return "suspend";
    default:
      return null; // e.g. expired: the system does that
  }
}

export type LifecycleOption = { to: string; action: LifecycleAction; destructive: boolean };

export function lifecycleOptions(from: string, allowed: readonly string[]): LifecycleOption[] {
  return [...allowed]
    .sort((a, b) => (ORDER.indexOf(a) === -1 ? 99 : ORDER.indexOf(a)) - (ORDER.indexOf(b) === -1 ? 99 : ORDER.indexOf(b)))
    .flatMap((to) => {
      const action = actionFor(from, to);
      return action ? [{ to, action, destructive: action === "archive" || action === "suspend" }] : [];
    });
}

/** Publish-check fields the backend reports (`lifecycle.publish_problems`) that the UI names. */
export const PUBLISH_FIELDS = ["title", "purpose", "category", "price", "city", "location", "price_type"] as const;
