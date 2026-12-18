"use client";

/**
 * Names the backend keeps in English, in the person's language (UX-RTL). A pipeline stage is translated only
 * while it still has its default name (`apps/leads/pipeline.py` DEFAULTS): a name the organization chose is
 * shown as they wrote it.
 */
import { useTranslations } from "next-intl";
import { useCallback } from "react";

const DEFAULT_STAGES: Record<string, string> = {
  new: "New", contacted: "Contacted", qualified: "Qualified", viewing: "Viewing", offer: "Offer", won: "Won", lost: "Lost",
};

type StageLike = { key?: string | null; name?: string | null };

export function useStageName(): (stage: StageLike | null | undefined) => string {
  const t = useTranslations("pipeline.stageName");
  return useCallback(
    (s) => (s?.key && s.name && DEFAULT_STAGES[s.key] === s.name ? t(s.key as "new") : (s?.name ?? "")),
    [t],
  );
}

/** A property subtype (`upper_portion`) in words; an unknown one as the backend names it. */
export function useSubtypeName(): (subtype: string, fallback?: string) => string {
  const t = useTranslations("listings.subtype");
  return useCallback((v, fallback) => (t.has(v as "house") ? t(v as "house") : (fallback ?? v.replace(/_/g, " "))), [t]);
}
