import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ComparePage, CompareProblem, getComparison, parseCurrency, parseIds } from "@/features/compare";

/**
 * SCR-PUB-017 `/compare?ids=a,b[,c,d][&display_currency=USD]` (FE-PUB-004): the public comparison the
 * assistant shares on WhatsApp. Rendered on the server from the public API. Not indexed: the address
 * is a personal selection, not a page of its own.
 */
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("compare");
  return { title: `${t("metaTitle")} — RealTron AI`, robots: { index: false } };
}

export default async function CompareRoute({ searchParams }: Props) {
  const q = await searchParams;
  const ids = parseIds(q.ids);
  if (!ids) return <CompareProblem kind="invalid" />;
  const result = await getComparison(ids, parseCurrency(q.display_currency));
  if (result.kind !== "found") return <CompareProblem kind={result.kind} />;
  return <ComparePage comparison={result.comparison} amenityLabels={result.amenityLabels} />;
}
