"use client";

/**
 * Performance · Funnel · Listings · AI assistant · Reports (FE-ANL-003/004/005). Each link only for those who may read that screen: the funnel
 * is the organization's (`reports.view_org`); performance and listings also show agents their own figures.
 * The period in the address goes along, so switching screens keeps it.
 */
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { useCapabilities } from "@/lib/permissions/react";
import { keepFocusInStrip } from "@/lib/scroll";
import { cn } from "@/lib/utils";

const PERIOD_KEYS = ["range", "from", "to"];

export function AnalyticsNav({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.nav");
  const caps = useCapabilities();
  const pathname = usePathname();
  const search = useSearchParams();
  const team = caps.has("reports.view_org");
  const self = caps.has("reports.view_self");
  const base = `/w/${orgId}/analytics`;
  const period = new URLSearchParams();
  for (const k of PERIOD_KEYS) {
    const v = search.get(k);
    if (v) period.set(k, v);
  }
  const q = period.toString();
  // UX-AUD-115: on a phone the strip scrolls; the current page's tab (Reports is last) must be in view.
  // The strip's own scroll position is moved, not `scrollIntoView`: that would also move the browser's
  // keyboard starting point to the tab, so the first Tab would skip "Skip to content".
  const navRef = useRef<HTMLElement>(null);
  const activeRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const nav = navRef.current;
    const tab = activeRef.current;
    if (!nav || !tab) return;
    const n = nav.getBoundingClientRect();
    const r = tab.getBoundingClientRect();
    if (r.right > n.right) nav.scrollLeft += r.right - n.right;
    else if (r.left < n.left) nav.scrollLeft -= n.left - r.left;
  }, [pathname]);
  const items = [
    { key: "performance", href: base, show: team || self, active: pathname === base },
    // The funnel has no period: nothing to carry.
    { key: "funnel", href: `${base}/funnel`, show: team, active: pathname.startsWith(`${base}/funnel`), period: false },
    { key: "listings", href: `${base}/listings`, show: team || self, active: pathname.startsWith(`${base}/listings`) },
    // FE-ANL-004: the AI assistant page lives at /w/[orgId]/ai (also linked from the side navigation).
    { key: "ai", href: `/w/${orgId}/ai`, show: caps.has("ai.usage_view"), active: pathname.startsWith(`/w/${orgId}/ai`) },
    // FE-ANL-005: reports have no period.
    { key: "reports", href: `/w/${orgId}/reports`, show: caps.has("reports.generate"), active: pathname.startsWith(`/w/${orgId}/reports`), period: false },
  ].filter((i) => i.show);
  if (items.length < 2) return null;
  return (
    <nav ref={navRef} aria-label={t("label")} className="-mb-px flex gap-1 overflow-x-auto border-b border-default" onFocus={keepFocusInStrip}>
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.period === false || !q ? i.href : `${i.href}?${q}`}
          ref={i.active ? activeRef : undefined}
          aria-current={i.active ? "page" : undefined}
          className={cn(
            "whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
            i.active ? "border-brand-solid text-default" : "border-transparent text-muted hover:text-default",
          )}
        >
          {t(i.key)}
        </Link>
      ))}
    </nav>
  );
}
