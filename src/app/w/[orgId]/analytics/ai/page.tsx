import { redirect } from "next/navigation";

/** SCR-ORG-083 AI assistant stats: one page with SCR-ORG-120 (FE-ANL-004); the period goes along. */
export default async function OrgAnalyticsAi({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { orgId } = await params;
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams)) if (["range", "from", "to"].includes(k) && typeof v === "string") q.set(k, v);
  const s = q.toString();
  redirect(`/w/${encodeURIComponent(orgId)}/ai${s ? `?${s}` : ""}`);
}
