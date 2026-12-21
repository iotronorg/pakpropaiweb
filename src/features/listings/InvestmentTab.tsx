"use client";

/**
 * FE-AI-005 Investment tab of the listing page (SCR-ORG-062): what buying this listing to let it would bring in, worked out
 * by the backend's calculator (no AI). Every assumption can be changed and says where it comes from, every figure
 * shows how it is worked out, and the backend's disclaimer stays with the figures. Nothing is saved.
 */
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Choice";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { MoneyInput } from "@/components/ui/MarketInputs";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { Alert, Card } from "@/components/ui/Surface";
import { isRTL } from "@/i18n/config";
import { toApiError } from "@/lib/api/errors";
import { formatMoney, formatNumber, type AppLocale } from "@/lib/format";
import type { WorkspaceOrgId } from "@/lib/session/types";
import type { ListingDetail } from "./api";
import { EMPTY_INPUTS, checkInputs, investmentBody, useInvestment, type Assumption, type Investment, type InvestmentInputs, type Problem } from "./investment";

const PAUSE_MS = 500;
type MoneyKey = "price" | "rent" | "other" | "purchase" | "tax";
type TextKey = "vacancy" | "maintenance" | "management" | "down" | "rate" | "years" | "holding";
/** Our field → the backend's assumption. */
const ASSUMPTION: Partial<Record<MoneyKey | TextKey, string>> = {
  price: "price", rent: "monthly_rent", other: "other_annual_costs", purchase: "purchase_costs", tax: "annual_property_tax",
  vacancy: "vacancy_pct", maintenance: "maintenance_pct", management: "management_pct", holding: "holding_years",
};
const LOAN_FIGURES = ["loan_amount", "monthly_loan_payment"];

function useSettled<V>(value: V, ms: number): V {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return settled;
}

function useText(currency: string) {
  const locale = useLocale() as AppLocale;
  // "5.8%" and amounts keep their order inside Urdu and Arabic sentences (LTR isolate).
  const isolate = (text: string) => (isRTL(locale) ? `⁦${text}⁩` : text);
  return {
    money: (v: number) => isolate(formatMoney(v, currency, { locale })),
    pct: (v: number) => isolate(`${formatNumber(v, { locale, maximumFractionDigits: 2 })}%`),
    number: (v: number) => formatNumber(v, { locale }),
  };
}

/** `inputs` live in the page, so leaving the tab doesn't lose them. */
export function InvestmentTab({ orgId, listing, inputs, onChange }: { orgId: WorkspaceOrgId; listing: ListingDetail; inputs: InvestmentInputs; onChange: (next: InvestmentInputs) => void }) {
  const t = useTranslations("listings.investment");
  const settled = useSettled(inputs, PAUSE_MS);
  const problems = checkInputs(inputs);
  const q = useInvestment(orgId, listing, investmentBody(settled), checkInputs(settled).length === 0);
  const waiting = q.isFetching || settled !== inputs;

  return (
    // The figures first: on a phone the form is long.
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section aria-labelledby="investment-results" className="min-w-0 space-y-4">
        <h2 id="investment-results" className="text-lg font-semibold text-default">
          {t("results")}
        </h2>
        <Results q={q} blocked={problems.length > 0} waiting={waiting} inputs={inputs} />
      </section>
      <Inputs listing={listing} v={inputs} onChange={onChange} problems={problems} used={q.data?.assumptions ?? []} />
    </div>
  );
}

/* ── What it assumes ──────────────────────────────────────────────────────── */

function Inputs({ listing, v, onChange, problems, used }: { listing: ListingDetail; v: InvestmentInputs; onChange: (next: InvestmentInputs) => void; problems: Problem[]; used: Assumption[] }) {
  const t = useTranslations("listings.investment");
  const text = useText(listing.currency);
  const set = (patch: Partial<InvestmentInputs>) => onChange({ ...v, ...patch });

  const error = (field: Problem["field"], empty: boolean) => {
    const p = problems.find((x) => x.field === field);
    return p && (empty ? t("needed") : t("range", { min: text.number(p.min), max: text.number(p.max) }));
  };
  /** The value used while the field is empty, and where it comes from. */
  const source = (field: MoneyKey | TextKey, show: (n: number) => string): ReactNode => {
    const a = used.find((x) => x.name === ASSUMPTION[field]);
    if (!a || a.source === "user" || typeof a.value !== "number") return null;
    const value = show(a.value);
    if (a.source === "platform_median" && a.detail?.n != null)
      return t("source.median", { value, n: a.detail.n, from: text.money(a.detail.p25 ?? 0), to: text.money(a.detail.p75 ?? 0) });
    if (a.source === "platform_default" && (a.detail?.note || field === "tax")) return t("source.none", { value });
    return t.has(`source.${a.source}`) ? t(`source.${a.source}` as "source.listing", { value }) : value;
  };
  const money = (field: MoneyKey) => (
    <Field label={t(`field.${field}`)} name={`inv-${field}`} error={error(field, v[field] == null)} helper={source(field, text.money)}>
      <MoneyInput value={v[field]} currency={listing.currency} maxFractionDigits={0} onChange={(n) => set({ [field]: n })} />
    </Field>
  );
  const typed = (field: TextKey, show: (n: number) => string = text.pct) => (
    <Field label={t(`field.${field}`)} name={`inv-${field}`} error={error(field, v[field].trim() === "")} helper={source(field, show)}>
      <Input dir="ltr" inputMode="decimal" autoComplete="off" maxLength={8} value={v[field]} onChange={(e) => set({ [field]: e.target.value })} />
    </Field>
  );

  return (
    <Card className="space-y-5 self-start p-4">
      <div>
        <h2 className="text-lg font-semibold text-default">{t("assumptions")}</h2>
        <p className="mt-0.5 text-sm text-muted">{t("assumptionsHelp")}</p>
      </div>
      <div className="space-y-4">
        {money("price")}
        {money("rent")}
        {typed("vacancy")}
        {typed("maintenance")}
        {typed("management")}
        {money("other")}
        {money("tax")}
        {money("purchase")}
      </div>
      <div className="space-y-4 border-t border-default pt-4">
        <Switch label={t("field.loan")} checked={v.loan} onCheckedChange={(loan) => set({ loan })} />
        {v.loan && (
          <>
            {typed("down")}
            {typed("rate")}
            {typed("years")}
          </>
        )}
      </div>
      <fieldset className="space-y-3 border-t border-default pt-4">
        <legend className="float-start w-full text-sm font-medium text-default">{t("field.growth")}</legend>
        <p className="clear-both text-xs text-muted">{t("growthHelp")}</p>
        <div className="grid grid-cols-3 gap-2">
          {v.growth.map((g, i) => (
            <Field key={i} label={<span className="sr-only">{t("field.growthN", { n: i + 1 })}</span>} name={`inv-growth${i}`} error={error(`growth${i}` as Problem["field"], false)}>
              {/* "text": phone number pads have no minus key, and a fall in price is allowed (FBG-151). */}
              <Input dir="ltr" inputMode="text" autoComplete="off" maxLength={8} value={g} onChange={(e) => set({ growth: v.growth.map((x, k) => (k === i ? e.target.value : x)) as InvestmentInputs["growth"] })} />
            </Field>
          ))}
        </div>
        {typed("holding", text.number)}
      </fieldset>
      <Button variant="ghost" size="sm" disabled={v === EMPTY_INPUTS} onClick={() => onChange(EMPTY_INPUTS)}>
        {t("reset")}
      </Button>
    </Card>
  );
}

/* ── What it comes to ─────────────────────────────────────────────────────── */

function Results({ q, blocked, waiting, inputs }: { q: ReturnType<typeof useInvestment>; blocked: boolean; waiting: boolean; inputs: InvestmentInputs }) {
  const t = useTranslations("listings.investment");
  if (blocked) return <Alert tone="warning" title={t("fix")} />;
  if (q.error) {
    const e = toApiError(q.error);
    if (e.fields.monthly_rent) return <Alert tone="info" title={t("needRent.title")}>{t("needRent.body")}</Alert>;
    if (e.kind === "throttled") return <Alert tone="warning" title={t("busy")} action={<Button size="sm" variant="secondary" onClick={() => void q.refetch()}>{t("again")}</Button>} />;
    return <Card><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Card>;
  }
  if (!q.data) return <div aria-busy><Skeleton className="h-96 w-full rounded-card" /></div>;
  return <Figures d={q.data} waiting={waiting} loan={inputs.loan} />;
}

function Figures({ d, waiting, loan }: { d: Investment; waiting: boolean; loan: boolean }) {
  const t = useTranslations("listings.investment");
  const text = useText(d.currency);
  const byName = new Map(d.figures.map((f) => [f.name, f]));
  const noCash = byName.get("cash_invested")?.value === 0;
  // With nothing paid in, a return on it means nothing (the backend answers 0).
  const show = (name: string) => {
    const f = byName.get(name);
    if (!f || (noCash && name === "cash_on_cash_pct")) return "—";
    return f.unit === "pct" ? text.pct(f.value) : text.money(f.value);
  };
  const label = (name: string) => (t.has(`figure.${name}`) ? t(`figure.${name}` as "figure.net_yield_pct") : name.replace(/_/g, " "));
  const rows = d.figures.filter((f) => !LOAN_FIGURES.includes(f.name) || (byName.get("loan_amount")?.value ?? 0) > 0);

  return (
    <div className="space-y-4">
      <p role="status" className="sr-only">
        {waiting ? t("updating") : t("summary", { gross: show("gross_yield_pct"), net: show("net_yield_pct"), cash: show("annual_cash_flow") })}
      </p>
      <div aria-busy={waiting || undefined} className={waiting ? "space-y-4 opacity-60" : "space-y-4"}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {["net_yield_pct", "gross_yield_pct", "annual_cash_flow", loan ? "cash_on_cash_pct" : "cash_invested"].map((name) => (
            <StatTile key={name} label={label(name)} value={show(name)} />
          ))}
        </div>
        {/* The backend's own words, next to the figures (English; KI-FE-041). */}
        <Alert tone="info" title={t("notAdvice")}>
          {d.disclaimer_code === "investment.disclaimer" ? (
            <span className="block">{t("disclaimer")}</span>
          ) : (
            <span lang="en" dir="ltr" className="block">{d.disclaimer}</span>
          )}
        </Alert>
        <Card className="p-4">
          <h3 className="mb-2 text-base font-semibold text-default">{t("how")}</h3>
          <dl className="divide-y divide-default text-sm">
            {rows.map((f) => (
              <div key={f.name} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2.5">
                <dt className="min-w-0 flex-1 basis-40">
                  <span className="font-medium text-default">{label(f.name)}</span>
                  <span className="block text-xs text-muted">
                    {t.has(`formula.${f.name}`) ? t(`formula.${f.name}` as "formula.net_yield_pct") : <span lang="en" dir="ltr">{f.formula}</span>}
                  </span>
                </dt>
                <dd className="tabular-nums text-default"><bdi>{show(f.name)}</bdi></dd>
              </div>
            ))}
          </dl>
        </Card>
        {d.scenarios.length > 0 && <Scenarios d={d} t={t} text={text} noCash={noCash} />}
        {d.notes.length > 0 && (
          <ul className="list-disc space-y-1 ps-5 text-xs text-muted">
            {d.notes.map((n, i) => {
              // FBG-151: notes we can say in the reader's language; the market's tax advice stays the backend's English.
              const c = d.note_codes?.[i];
              if (c?.code === "pk_236k_not_included") return <li key={n}>{t("note.pk_236k_not_included")}</li>;
              if (c?.code === "loan_paid_off") return <li key={n}>{t("note.loan_paid_off", { years: Number(c.values.tenure_years) })}</li>;
              return <li key={n} lang="en" dir="ltr">{n}</li>;
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function Scenarios({ d, t, text, noCash }: { d: Investment; t: ReturnType<typeof useTranslations<"listings.investment">>; text: ReturnType<typeof useText>; noCash: boolean }) {
  const loan = d.scenarios.some((s) => s.loan_balance_at_end > 0);
  const columns: Array<[string, (s: Investment["scenarios"][number]) => string]> = [
    [t("scenario.value"), (s) => text.money(s.value_at_end)],
    ...(loan ? [[t("scenario.loan"), (s) => text.money(s.loan_balance_at_end)] as [string, (s: Investment["scenarios"][number]) => string]] : []),
    [t("scenario.total"), (s) => text.money(s.total_return)],
    [t("scenario.roi"), (s) => (noCash ? "—" : text.pct(s.roi_pct))],
  ];
  return (
    <Card className="p-4">
      <h3 className="text-base font-semibold text-default">{t("scenario.title", { years: d.scenarios[0].holding_years })}</h3>
      {/* Backend session 51 counts the loan paid off (FBG-150); an older backend doesn't. */}
      <p className="mt-0.5 text-xs text-muted">{d.scenarios.some((s) => s.principal_repaid !== undefined) ? t("scenario.helpFull") : t("scenario.help")}</p>
      {/* Scrolls sideways on phones: focusable and named (FE-QA-003). */}
      <div role="group" aria-label={t("scenario.title", { years: d.scenarios[0].holding_years })} tabIndex={0} className="mt-2 overflow-x-auto focus-visible:outline-2 focus-visible:outline-focus">
        <table className="w-full min-w-[30rem] text-sm">
          <thead>
            <tr className="border-b border-default text-xs text-muted">
              <th scope="col" className="py-2 pe-3 text-start font-medium">{t("scenario.growth")}</th>
              {columns.map(([name]) => <th key={name} scope="col" className="py-2 pe-3 text-start font-medium">{name}</th>)}
            </tr>
          </thead>
          <tbody>
            {d.scenarios.map((s) => (
              <tr key={s.appreciation_pct} className="border-b border-default last:border-0">
                <th scope="row" className="py-2 pe-3 text-start font-medium text-default">{text.pct(s.appreciation_pct)}</th>
                {columns.map(([name, value]) => <td key={name} className="py-2 pe-3 tabular-nums text-default"><bdi>{value(s)}</bdi></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
