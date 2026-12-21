/**
 * Which decisions an open item accepts, from the listing's status (backend `moderation.services.decide`):
 *
 *   pending_review          approve → published · reject → draft (reason) · suspend (reason)   dismiss is refused
 *   published, under_offer  approve = keep and accept the content · suspend (reason) · dismiss  reject is refused
 *   suspended (appeals)     approve = reinstate (overturn) · dismiss = stays down (uphold)       suspend is a no-op
 *   anything else           dismiss (the lister withdrew it; approve/reject are refused)
 *
 * reject and suspend need a reason code; the note (≤ 400) is shown to the lister.
 */
export type Decision = "approve" | "reject" | "suspend" | "dismiss";

export const REASON_CODES = ["incomplete", "misleading", "price", "duplicate", "prohibited", "fraud", "unavailable", "other"] as const;
export type ReasonCode = (typeof REASON_CODES)[number];

/** Codes from the automated checks (`moderation/checks.py`, `properties/duplicates.py`); unknown codes are shown as they are. */
export const KNOWN_FLAGS = [
  "prohibited_content",
  "external_link",
  "assistant_instructions",
  "price_outlier",
  "possible_duplicate",
  "image_reused",
  "reposted_after_takedown",
] as const;

export const NOTE_MAX = 400;

export function allowedDecisions(listingStatus: string | null | undefined): Decision[] {
  switch (listingStatus) {
    case "pending_review":
      return ["approve", "reject", "suspend"];
    case "published":
    case "under_offer":
      return ["approve", "suspend", "dismiss"];
    case "suspended":
      return ["approve", "dismiss"];
    default:
      return ["dismiss"];
  }
}

export function needsReasonCode(d: Decision): boolean {
  return d === "reject" || d === "suspend";
}

/** The label name under `moderation.decision.*`: on a suspended listing approve/dismiss read as reinstate/keep down. */
export function decisionLabel(d: Decision, listingStatus: string | null | undefined): string {
  if (listingStatus === "suspended") return d === "approve" ? "reinstate" : d === "dismiss" ? "keepDown" : d;
  if (d === "approve" && (listingStatus === "published" || listingStatus === "under_offer")) return "keep";
  return d;
}

/** Keyboard shortcuts on the review page (SCR-MOD-003): A approve, R reject, S suspend, D dismiss, N next. */
export const SHORTCUTS: Record<string, Decision | "next"> = { a: "approve", r: "reject", s: "suspend", d: "dismiss", n: "next" };
