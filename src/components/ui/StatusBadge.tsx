/**
 * StatusBadge — dot + label (never colour alone). FRONTEND_DESIGN_SYSTEM §2.3, §6.
 *
 * `statusTone(domain, value)` holds the fixed product-wide status → colour
 * mapping so every screen shows e.g. "pending_review" in the same colour.
 */
import { cn } from "@/lib/utils";

export type Tone = "neutral" | "brand" | "success" | "warning" | "danger" | "info" | "ai" | "sponsored";

const toneClasses: Record<Tone, { badge: string; dot: string }> = {
  neutral: { badge: "bg-muted text-muted border-default", dot: "bg-neutral-solid" },
  brand: { badge: "bg-brand-subtle text-brand-fg border-brand-border", dot: "bg-brand-solid" },
  success: { badge: "bg-success-subtle text-success-fg border-success-border", dot: "bg-success-solid" },
  warning: { badge: "bg-warning-subtle text-warning-fg border-warning-border", dot: "bg-warning-solid" },
  danger: { badge: "bg-danger-subtle text-danger-fg border-danger-border", dot: "bg-danger-solid" },
  info: { badge: "bg-info-subtle text-info-fg border-info-border", dot: "bg-info-solid" },
  ai: { badge: "bg-ai-subtle text-ai-fg border-ai-border", dot: "bg-ai-solid" },
  sponsored: { badge: "bg-sponsored-subtle text-sponsored-fg border-transparent", dot: "bg-sponsored-fg" },
};

export type StatusDomain = "listing" | "lead" | "routing" | "appointment" | "offer" | "verification";

const STATUS_TONES: Record<StatusDomain, Record<string, Tone>> = {
  listing: {
    draft: "neutral", pending_review: "warning", published: "success", under_offer: "info",
    sold: "brand", let: "brand", expired: "neutral", archived: "neutral", suspended: "danger",
  },
  lead: { new: "info", warm: "warning", qualified: "success", cold: "neutral", blocked_malicious: "danger" },
  routing: { ai_queue: "ai", org_queue: "warning", agent_assigned: "success", closed: "neutral" },
  appointment: {
    scheduled: "warning", confirmed: "success", completed: "brand", cancelled: "neutral",
    no_show: "danger", rescheduled: "info",
  },
  offer: { open: "info", countered: "warning", accepted: "success", rejected: "danger", expired: "neutral", withdrawn: "neutral" },
  verification: { verified: "success", pending: "warning", unverified: "neutral", disputed: "danger" },
};

export function statusTone(domain: StatusDomain, value: string | null | undefined): Tone {
  return (value && STATUS_TONES[domain][value]) || "neutral";
}

/** Lead score band: 0–39 neutral · 40–69 warning · 70–100 success (backend "hot" ≥ 70). */
export function scoreTone(score: number | null | undefined): Tone {
  if (score == null) return "neutral";
  if (score >= 70) return "success";
  if (score >= 40) return "warning";
  return "neutral";
}

export function StatusBadge({
  tone = "neutral",
  label,
  variant = "dot",
  className,
  title,
}: {
  tone?: Tone;
  label: string;
  /** "dot" (status) or "solid" (labels such as AI, Sponsored). */
  variant?: "dot" | "solid";
  className?: string;
  title?: string;
}) {
  const t = toneClasses[tone];
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-badge border px-1.5 py-0.5 text-xs font-medium leading-4",
        t.badge,
        className,
      )}
    >
      {variant === "dot" && <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", t.dot)} />}
      {label}
    </span>
  );
}
