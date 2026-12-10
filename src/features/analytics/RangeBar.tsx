"use client";

/**
 * FE-ANL-006 period control shared by the analytics screens: a preset (last 7/30/90 days, this month, last
 * month) or a custom period of local days (checked like the backend before asking), and "Compare with the
 * period before". Everything lives in the address, so a view can be shared and survives a reload.
 */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Choice";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useSession } from "@/lib/session/use-session";
import { MAX_DAYS, PRESETS, checkRange, previousRange, readRange, todayIn, type DayRange, type RangeProblem, type RangeState } from "./range";

/** Address helper: set or clear query values without a history entry. */
export function useSetParams() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  /** `scroll`: back to the top (a change of view, such as opening one agent); otherwise the page stays put. */
  return (next: Record<string, string | null>, { scroll = false }: { scroll?: boolean } = {}) => {
    const q = new URLSearchParams(search.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    const s = q.toString();
    router.replace(`${pathname}${s ? `?${s}` : ""}`, { scroll });
    // Next scrolls only when a segment changes; a change of search params alone keeps the page where it was.
    if (scroll) window.scrollTo({ top: 0 });
  };
}

/** The period in the address; "today" is the session's display zone (the organization's market unless the person chose one). */
export function useRangeState(): RangeState & { today: string; previous: DayRange } {
  const search = useSearchParams();
  const { data: session } = useSession();
  const today = todayIn(session?.timeZone);
  const key = search.toString();
  return useMemo(() => {
    const state = readRange(new URLSearchParams(key), today);
    return { ...state, today, previous: previousRange(state.range) };
  }, [key, today]);
}

/** "3 Nov – 2 Dec 2026", from local days (UTC so the day never moves). */
export function useFormatRange() {
  const locale = useLocale();
  return (r: DayRange) => {
    const d = (s: string) => new Date(`${s}T00:00:00Z`);
    try {
      return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).formatRange(d(r.from), d(r.to));
    } catch {
      return `${r.from} – ${r.to}`;
    }
  };
}

export function RangeBar({ state, compareLabel = true }: { state: RangeState & { today: string }; compareLabel?: boolean }) {
  const t = useTranslations("analytics.range");
  const setParams = useSetParams();
  const [from, setFrom] = useState(state.preset === "custom" && !state.problem ? state.range.from : "");
  const [to, setTo] = useState(state.preset === "custom" && !state.problem ? state.range.to : "");
  const [custom, setCustom] = useState(state.preset === "custom");
  const [problem, setProblem] = useState<RangeProblem | null>(state.problem);

  const pick = (v: string) => {
    if (v === "custom") {
      setCustom(true);
      if (!from && !to) {
        setFrom(state.range.from);
        setTo(state.range.to);
      }
      return;
    }
    setCustom(false);
    setProblem(null);
    setParams({ range: v === "30d" ? null : v, from: null, to: null });
  };
  const apply = (e: FormEvent) => {
    e.preventDefault();
    const p = checkRange(from, to);
    setProblem(p);
    if (!p) setParams({ range: "custom", from, to });
  };
  const problemText = problem ? t(`problem.${problem}`, { max: MAX_DAYS }) : undefined;

  return (
    <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
      <Field label={t("label")} className="w-48">
        <Select
          value={custom ? "custom" : state.preset}
          onValueChange={pick}
          options={PRESETS.map((p) => ({ value: p, label: t(`preset.${p}`) }))}
        />
      </Field>
      {custom && (
        <form onSubmit={apply} className="flex flex-wrap items-end gap-3" noValidate>
          <Field label={t("from")} className="w-40" error={problem === "missing" && !from ? problemText : undefined}>
            <Input type="date" value={from} max={state.today} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label={t("to")} className="w-40" error={problem && problem !== "missing" ? problemText : problem === "missing" && from ? problemText : undefined}>
            <Input type="date" value={to} max={state.today} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <Button type="submit" variant="secondary">{t("apply")}</Button>
        </form>
      )}
      {compareLabel && (
        <Switch
          label={t("compare")}
          checked={state.compare}
          onCheckedChange={(on) => setParams({ compare: on ? "1" : null })}
          className="pb-2"
        />
      )}
    </div>
  );
}
