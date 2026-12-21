"use client";

/**
 * SCR-PUB-011 owner status banner: for the listing's manager (owner, listing agent, the organization's
 * staff — backend `can_manage`), the listing's status and a way to manage it. Rendered only when the
 * visitor has a session cookie, so signed-out visitors make no extra request.
 *
 * `properties/{id}/` answers within an organization (`X-Organization-ID`), so each membership is asked,
 * primary first, then once without an organization (private owners). A manager is found → banner;
 * otherwise nothing (403/404/any error: the banner is optional).
 */
import { useQuery } from "@tanstack/react-query";
import { Settings2 } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { AppealListing } from "@/features/listing-appeal/AppealListing";
import { probeOrder } from "@/features/links/resolve";
import { toApiError } from "@/lib/api/errors";
import { propertiesRetrieve } from "@/lib/api/generated/endpoints/properties/properties";
import { useSession } from "@/lib/session/use-session";
import type { Session } from "@/lib/session/types";
import { cn } from "@/lib/utils";

export type Managed = { status: string; orgId: string | null };

export async function findManaged(id: string, session: Session, signal?: AbortSignal): Promise<Managed | null> {
  const orgs = probeOrder(session);
  for (const org of [...orgs, ""]) {
    try {
      const p = await propertiesRetrieve(encodeURIComponent(id), { headers: { "X-Organization-ID": org }, signal });
      if (!p.can_manage) return null;
      const owner = p.organization_id && orgs.includes(p.organization_id) ? p.organization_id : null;
      return { status: p.status, orgId: owner };
    } catch (e) {
      const kind = toApiError(e).kind;
      if (kind === "not_found" || kind === "forbidden" || kind === "feature_disabled") continue;
      return null;
    }
  }
  return null;
}

const TONE: Record<string, string> = {
  published: "border-success-border bg-success-subtle",
  under_offer: "border-success-border bg-success-subtle",
  pending_review: "border-warning-border bg-warning-subtle",
  suspended: "border-danger-border bg-danger-subtle",
};

/** Whether the signed-in visitor manages this listing (null: no, or not signed in). Shared with ReportListing. */
export function useManagedListing(id: string) {
  const { data: session } = useSession();
  return useQuery({
    queryKey: ["public-listing-manage", id, session?.user.id],
    queryFn: ({ signal }) => findManaged(id, session!, signal),
    enabled: !!session,
    retry: false,
    staleTime: 60_000,
  });
}

export function ManageBanner({ id }: { id: string }) {
  const t = useTranslations("publicListing");
  const tListing = useTranslations("listings");
  const m = useManagedListing(id).data;
  if (!m) return null;
  const status = tListing.has(`status.${m.status}`) ? tListing(`status.${m.status}`) : m.status;
  const hint = ["draft", "pending_review", "suspended", "expired", "published"].includes(m.status) ? t(`manage.hint.${m.status}`) : t("manage.hint.other");
  return (
    <section
      aria-label={t("manage.label")}
      className={cn("flex flex-wrap items-center justify-between gap-3 rounded-card border px-4 py-3", TONE[m.status] ?? "border-default bg-subtle")}
    >
      <div className="min-w-0 text-sm">
        <p className="font-medium text-default">{t("manage.title", { status })}</p>
        <p className="text-muted">{hint}</p>
      </div>
      {m.status === "suspended" && <AppealListing listingId={id} orgId={m.orgId} />}
      {m.orgId ? (
        <Link
          href={`/w/${encodeURIComponent(m.orgId)}/listings/${encodeURIComponent(id)}`}
          className="inline-flex h-9 items-center gap-2 rounded-control bg-brand-solid px-3 text-sm font-medium text-on-brand hover:bg-brand-solid-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <Settings2 aria-hidden className="size-4" />
          {t("manage.action")}
        </Link>
      ) : (
        <p className="text-sm text-muted">{t("manage.noWorkspace")}</p>
      )}
    </section>
  );
}
