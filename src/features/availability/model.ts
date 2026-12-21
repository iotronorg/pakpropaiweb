/**
 * FE-CAL-002 viewing hours — `GET/PUT availability/` (AvailabilityView, backend pakpropai@0dc22d9).
 *
 * Rules: {weekday 0=Mon…6, start, end ("HH:MM[:SS]"), timezone, slot_minutes 15–240}.
 * Exceptions: {date, available, start?, end?, timezone}:
 *   available=false, no times → off all day
 *   available=false, times    → off for that part of the day
 *   available=true,  times    → extra hours
 * PUT replaces everything (≤ 50 rules, ≤ 200 exceptions; one weekday's hours must not overlap).
 * Missing `timezone` → the user's market zone.
 */

export const MAX_RULES = 50;
export const MAX_EXCEPTIONS = 200;
export const SLOT_CHOICES = [15, 30, 45, 60, 90, 120] as const;
export const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

export type ApiRule = { weekday: number; start: string; end: string; timezone?: string; slot_minutes: number };
export type ApiException = { date: string; available: boolean; start: string | null; end: string | null; timezone?: string };
export type ApiAvailability = { rules: ApiRule[]; exceptions: ApiException[] };

export type Span = { id: string; start: string; end: string };
export type ExceptionKind = "off" | "offPart" | "extra";
export type DayOff = { id: string; date: string; kind: ExceptionKind; start: string; end: string };
export type Hours = { days: Span[][]; slotMinutes: number; exceptions: DayOff[]; timeZone: string | null };

let seq = 0;
export const newId = () => `r${++seq}`;
const hm = (t: string | null | undefined) => (t ?? "").slice(0, 5);

export function fromApi(a: ApiAvailability): Hours {
  const days: Span[][] = WEEKDAYS.map(() => []);
  for (const r of [...a.rules].sort((x, y) => x.start.localeCompare(y.start))) {
    days[r.weekday]?.push({ id: newId(), start: hm(r.start), end: hm(r.end) });
  }
  return {
    days,
    slotMinutes: a.rules[0]?.slot_minutes ?? 60,
    timeZone: a.rules[0]?.timezone ?? a.exceptions[0]?.timezone ?? null,
    exceptions: [...a.exceptions]
      .sort((x, y) => x.date.localeCompare(y.date))
      .map((x) => ({
        id: newId(),
        date: x.date,
        kind: x.available ? "extra" : x.start ? "offPart" : "off",
        start: hm(x.start) || "10:00",
        end: hm(x.end) || "13:00",
      })),
  };
}

export function toApi(h: Hours): ApiAvailability {
  const tz = h.timeZone ? { timezone: h.timeZone } : {};
  return {
    rules: h.days.flatMap((spans, weekday) => spans.map((s) => ({ weekday, start: s.start, end: s.end, slot_minutes: h.slotMinutes, ...tz }))),
    exceptions: h.exceptions.map((x) => ({
      date: x.date,
      available: x.kind === "extra",
      start: x.kind === "off" ? null : x.start,
      end: x.kind === "off" ? null : x.end,
      ...tz,
    })),
  };
}

export type Problem =
  | { where: "span"; id: string; code: "order" | "empty" }
  | { where: "day"; day: number; code: "overlap" }
  | { where: "exception"; id: string; code: "order" | "date" | "past" | "duplicate" }
  | { where: "all"; code: "tooMany" };

/** Client checks mirroring the backend's, so the user sees them on the row. `today` = "YYYY-MM-DD" in the agent's zone. */
export function validate(h: Hours, today: string): Problem[] {
  const out: Problem[] = [];
  h.days.forEach((spans, day) => {
    for (const s of spans) {
      if (!s.start || !s.end) out.push({ where: "span", id: s.id, code: "empty" });
      else if (s.end <= s.start) out.push({ where: "span", id: s.id, code: "order" });
    }
    const sorted = spans.filter((s) => s.start && s.end).sort((a, b) => a.start.localeCompare(b.start));
    if (sorted.some((s, i) => i > 0 && s.start < sorted[i - 1]!.end)) out.push({ where: "day", day, code: "overlap" });
  });
  const seen = new Set<string>();
  for (const x of h.exceptions) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(x.date)) out.push({ where: "exception", id: x.id, code: "date" });
    else if (x.date < today) out.push({ where: "exception", id: x.id, code: "past" });
    else if (x.kind !== "off" && (!x.start || !x.end || x.end <= x.start)) out.push({ where: "exception", id: x.id, code: "order" });
    // The same kind twice on one date is almost always a mistake (an off-part and extra hours together are fine).
    const k = `${x.date}|${x.kind}`;
    if (seen.has(k)) out.push({ where: "exception", id: x.id, code: "duplicate" });
    seen.add(k);
  }
  const rules = h.days.reduce((n, d) => n + d.length, 0);
  if (rules > MAX_RULES || h.exceptions.length > MAX_EXCEPTIONS) out.push({ where: "all", code: "tooMany" });
  return out;
}

/** Hours per week, for the summary ("38 h a week"). */
export function weeklyMinutes(h: Hours): number {
  const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return h.days.flat().reduce((n, s) => n + (s.start && s.end && s.end > s.start ? min(s.end) - min(s.start) : 0), 0);
}
