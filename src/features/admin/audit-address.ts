/** Where an old `/admin/audit-log` address goes (KI-123): the same filters under the trail's names. */
export function trailAddress(old: Record<string, string | string[] | undefined>): string {
  const q = new URLSearchParams();
  for (const [from, to] of [["action", "kind"], ["actor", "actor"], ["model", "target_type"], ["target_id", "target_id"]] as const) {
    const v = old[from];
    if (typeof v === "string" && v) q.set(to, v);
  }
  const s = q.toString();
  return `/admin/audit-events${s ? `?${s}` : ""}`;
}
