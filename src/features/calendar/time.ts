/**
 * Wall-clock ↔ instant in an IANA zone, for `<input type="datetime-local">`
 * (which has no zone). The agent picks a time "in Asia/Karachi" whatever the
 * browser's zone is.
 */

const PARTS = { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" } as const;

function partsIn(ms: number, timeZone?: string) {
  const out: Record<string, number> = {};
  for (const p of new Intl.DateTimeFormat("en-US", { ...PARTS, timeZone }).formatToParts(new Date(ms))) {
    if (p.type !== "literal") out[p.type] = Number(p.value);
  }
  return out;
}

/** Milliseconds the zone is ahead of UTC at that instant. */
function offset(ms: number, timeZone?: string) {
  const p = partsIn(ms, timeZone);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}

const WALL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** "2026-12-05T15:30" in `timeZone` → ISO instant; null when not a valid value. */
export function wallToIso(wall: string, timeZone?: string): string | null {
  const m = WALL.exec(wall);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  if (!timeZone) return new Date(y, mo - 1, d, h, mi).toISOString();
  let ms = guess - offset(guess, timeZone);
  ms = guess - offset(ms, timeZone); // second pass settles DST edges
  return new Date(ms).toISOString();
}

/** ISO instant → "2026-12-05T15:30" as seen in `timeZone`. */
export function isoToWall(iso: string | Date, timeZone?: string): string {
  const p = partsIn(new Date(iso).getTime(), timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour % 24)}:${pad(p.minute)}`;
}

/** [start, end) of the calendar day containing `at`, as seen in `timeZone`, as ISO instants. */
export function dayBounds(timeZone?: string, at: Date = new Date()): { start: string; end: string } {
  const day = isoToWall(at, timeZone).slice(0, 10);
  const [y, m, d] = day.split("-").map(Number);
  const next = new Date(Date.UTC(y!, m! - 1, d! + 1)).toISOString().slice(0, 10);
  return { start: wallToIso(`${day}T00:00`, timeZone)!, end: wallToIso(`${next}T00:00`, timeZone)! };
}

/** "2026-12-21" plus `n` days (calendar arithmetic, no zone). */
export function addDaysToDay(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + n)).toISOString().slice(0, 10);
}

/** The Monday (YYYY-MM-DD) of the week containing `day` (UX-AUD-113: weeks start on Monday). */
export function mondayOf(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay(); // 0 = Sunday
  return addDaysToDay(day, -((weekday + 6) % 7));
}

/** A week (from its Monday) as ISO instants in `timeZone`, and its seven days. */
export function weekRange(monday: string, timeZone?: string): { start: string; end: string; days: string[] } {
  const days = Array.from({ length: 7 }, (_, i) => addDaysToDay(monday, i));
  return { start: wallToIso(`${monday}T00:00`, timeZone)!, end: wallToIso(`${addDaysToDay(monday, 7)}T00:00`, timeZone)!, days };
}
