"use client";

/**
 * FE-ADMIN-015 AI console evals (SCR-ADM-025, `admin.ai.ops`: super and AI admins).
 *
 *  /admin/ai/evals       offline eval runs, newest first, with a pager; "Run evals" (all suites or some) runs on
 *                        the server while the dialog waits, then opens the new run
 *  /admin/ai/evals/[id]  one run: result, suites with pass rate by language, failures (the backend keeps ≤20
 *                        per suite) with what was expected and what was found
 *
 * Live runs (paid models) are only possible from the command line; the console never asks for one.
 */
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowLeft, Play } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Choice";
import { DataTable } from "@/components/ui/DataTable";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { ownMessage, toApiError } from "@/lib/api/errors";
import type { AIOpsEvalRun } from "@/lib/api/generated/model/aIOpsEvalRun";
import { formatDateTime, formatNumber, formatRelative, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { EVAL_PAGE, KNOWN_SUITES, evalValue, readSuite, useEvalRun, useEvalRuns, useRunEvals, type EvalSuiteDetail } from "./ai-api";
import { Code, Header, Notice, useDuration, useSetParams } from "./AiPages";
import { Pager } from "./Pager";

const linkClass = "text-default hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
const runHref = (id: string) => `/admin/ai/evals/${id}`;

function useSuiteName() {
  const t = useTranslations("admin.ai.evals.suite");
  return (name: string) => ((KNOWN_SUITES as readonly string[]).includes(name) ? t(name as (typeof KNOWN_SUITES)[number]) : name);
}

/** Who started a run: you, another admin, or the command line (no user). */
function useStartedBy() {
  const t = useTranslations("admin.ai.evals");
  const { data: session } = useSession();
  return (by: string | null) => (!by ? t("by.command") : by === session?.user.id ? t("by.you") : t("by.admin"));
}

function Result({ passed }: { passed: boolean }) {
  const t = useTranslations("admin.ai.evals");
  return <StatusBadge tone={passed ? "success" : "danger"} label={passed ? t("passed") : t("failed")} />;
}

/* ── List ─────────────────────────────────────────────────────────────────── */

export function AiEvalsPage() {
  const t = useTranslations("admin.ai.evals");
  const locale = useLocale() as AppLocale;
  const search = useSearchParams();
  const setParams = useSetParams();
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const duration = useDuration();
  const startedBy = useStartedBy();
  const suiteName = useSuiteName();
  const page = Math.max(1, Math.floor(Number(search.get("page"))) || 1);
  const runs = useEvalRuns(page);
  const [running, setRunning] = useState(false);
  const pages = runs.data ? Math.max(1, Math.ceil(runs.data.count / EVAL_PAGE)) : 1;

  const columns = useMemo<ColumnDef<AIOpsEvalRun>[]>(
    () => [
      {
        id: "when",
        header: t("col.when"),
        enableSorting: false,
        cell: ({ row }) => (
          <Link href={runHref(row.original.id)} className={`${linkClass} underline`}>
            {formatDateTime(row.original.created_at, { locale, timeZone })}
          </Link>
        ),
      },
      { id: "result", header: t("col.result"), enableSorting: false, cell: ({ row }) => <Result passed={row.original.passed} /> },
      {
        id: "cases",
        header: t("col.cases"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="tabular-nums">
            {t("casesValue", { failed: formatNumber(row.original.failed, { locale }), total: formatNumber(row.original.total, { locale }) })}
          </span>
        ),
      },
      {
        id: "suites",
        header: t("col.suites"),
        enableSorting: false,
        cell: ({ row }) => <span className="text-sm text-muted">{row.original.suites.map((s) => suiteName(s.suite)).join(", ")}</span>,
      },
      { id: "by", header: t("col.by"), enableSorting: false, cell: ({ row }) => <span className="text-sm text-muted">{startedBy(row.original.started_by)}</span> },
      { id: "duration", header: t("col.duration"), enableSorting: false, cell: ({ row }) => <span className="tabular-nums text-muted">{duration(row.original.duration_ms)}</span> },
    ],
    [t, locale, timeZone, duration, startedBy, suiteName],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <Header title={t("title")} subtitle={t("subtitle")}>
        <Button onClick={() => setRunning(true)} icon={<Play aria-hidden className="size-4" />}>
          {t("run.label")}
        </Button>
      </Header>
      <DataTable
        caption={t("caption")}
        data={runs.data?.results ?? []}
        columns={columns}
        getRowId={(r) => r.id}
        loading={runs.isPending}
        error={runs.error}
        onRetry={() => void runs.refetch()}
        empty={<EmptyState title={t("empty")} description={t("emptyHelp")} />}
        renderCard={(r) => (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={runHref(r.id)} className={`${linkClass} font-medium underline`}>
                {formatDateTime(r.created_at, { locale, timeZone })}
              </Link>
              <Result passed={r.passed} />
            </div>
            <span className="block text-xs text-muted">
              {t("casesValue", { failed: formatNumber(r.failed, { locale }), total: formatNumber(r.total, { locale }) })} · {startedBy(r.started_by)} · {duration(r.duration_ms)}
            </span>
            <span className="block text-xs text-subtle">{r.suites.map((s) => suiteName(s.suite)).join(", ")}</span>
          </div>
        )}
      />
      <Pager page={page} pages={pages} onPage={(p) => setParams({ page: p > 1 ? String(p) : null })} />
      {running && <RunDialog available={runs.data?.available_suites?.length ? runs.data.available_suites : KNOWN_SUITES} onClose={() => setRunning(false)} />}
    </div>
  );
}

function RunDialog({ available, onClose }: { available: readonly string[]; onClose: () => void }) {
  const t = useTranslations("admin.ai.evals.run");
  const tu = useTranslations("ui");
  const suiteName = useSuiteName();
  const router = useRouter();
  const run = useRunEvals(available);
  const [chosen, setChosen] = useState<string[]>([...available]);
  const [error, setError] = useState<string | null>(null);
  const toggle = (s: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setChosen((x) => (e.target.checked ? available.filter((k) => k === s || x.includes(k)) : x.filter((k) => k !== s)));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (chosen.length === 0) return setError(t("error.none"));
    try {
      const r = await run.mutateAsync(chosen);
      router.push(runHref(r.id));
    } catch (err) {
      const apiErr = toApiError(err);
      const field = apiErr.fieldError("suites") ?? apiErr.fieldError("live");
      setError(apiErr.status === 403 ? t("error.forbidden") : (field ?? ownMessage(err) ?? tu(`error.message.${apiErr.kind}`)));
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !run.isPending && onClose()}>
      <DialogContent
        title={t("title")}
        description={t("body")}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={run.isPending}>
              {t("cancel")}
            </Button>
            <Button type="submit" form="run-evals" loading={run.isPending}>
              {t("submit")}
            </Button>
          </>
        }
      >
        <form id="run-evals" onSubmit={submit} noValidate className="space-y-3" aria-busy={run.isPending}>
          <fieldset className="space-y-2" disabled={run.isPending}>
            <legend className="mb-1 text-sm font-medium text-default">{t("suites")}</legend>
            {available.map((s) => (
              <Checkbox key={s} label={suiteName(s)} description={<Code>{s}</Code>} checked={chosen.includes(s)} onChange={toggle(s)} />
            ))}
          </fieldset>
          {run.isPending && <Notice>{t("busy")}</Notice>}
          {error && <Alert tone="danger" title={error} />}
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ── One run ──────────────────────────────────────────────────────────────── */

export function AiEvalDetailPage({ id }: { id: string }) {
  const t = useTranslations("admin.ai.evals");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const duration = useDuration();
  const startedBy = useStartedBy();
  const run = useEvalRun(id);

  const back = (
    <Link href="/admin/ai/evals" className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default">
      <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
      {t("back")}
    </Link>
  );

  if (run.isPending) {
    return (
      <div className="mx-auto max-w-5xl space-y-4" aria-busy="true">
        {back}
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (run.isError || !run.data) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        {back}
        {run.isError ? <ErrorState error={run.error} onRetry={() => void run.refetch()} headingLevel={1} /> : <EmptyState title={t("notFound")} headingLevel={1} />}
      </div>
    );
  }

  const r = run.data;
  const suites = r.suites.map(readSuite);
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {back}
      <header className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold text-default">{t("runTitle", { when: formatDateTime(r.created_at, { locale, timeZone }) })}</h1>
          <Result passed={r.passed} />
        </div>
        <p className="text-sm text-muted">{formatRelative(r.created_at, { locale, timeZone })}</p>
      </header>

      <Card className="p-4">
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-muted">{t("col.cases")}</dt>
            <dd className="tabular-nums">{t("casesValue", { failed: formatNumber(r.failed, { locale }), total: formatNumber(r.total, { locale }) })}</dd>
          </div>
          <div>
            <dt className="text-muted">{t("col.by")}</dt>
            <dd>{startedBy(r.started_by)}</dd>
          </div>
          <div>
            <dt className="text-muted">{t("col.duration")}</dt>
            <dd className="tabular-nums">{duration(r.duration_ms)}</dd>
          </div>
          <div>
            <dt className="text-muted">{t("appVersion")}</dt>
            <dd>{r.app_version ? <Code>{r.app_version}</Code> : <span className="text-muted">{t("noVersion")}</span>}</dd>
          </div>
        </dl>
      </Card>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-default">{t("suitesTitle")}</h2>
        {suites.length === 0 ? (
          <Card>
            <EmptyState title={t("noSuites")} />
          </Card>
        ) : (
          suites.map((s, i) => <SuiteCard key={`${s.suite}-${i}`} s={s} />)
        )}
      </section>
    </div>
  );
}

function SuiteCard({ s }: { s: EvalSuiteDetail }) {
  const t = useTranslations("admin.ai.evals");
  const locale = useLocale() as AppLocale;
  const suiteName = useSuiteName();
  const failed = Math.max(0, s.total - s.passed);
  const headingId = `suite-${s.suite || "x"}`;
  const n = (v: number) => formatNumber(v, { locale });
  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={headingId} className="text-base font-semibold text-default">
          {suiteName(s.suite)} <Code>{s.suite}</Code>
        </h3>
        <div className="flex items-center gap-2">
          <span className="text-sm tabular-nums text-muted">{t("passedOf", { passed: n(s.passed), total: n(s.total) })}</span>
          <Result passed={failed === 0} />
        </div>
      </div>
      {s.byLanguage.length > 0 && (
        <p className="text-sm text-muted">
          <span className="me-1">{t("byLanguage")}</span>
          {s.byLanguage.map((l, i) => (
            <span key={l.lang}>
              {i > 0 && " · "}
              <Code>{l.lang}</Code> {t("passedOf", { passed: n(l.passed), total: n(l.total) })}
            </span>
          ))}
        </p>
      )}
      {s.failures.length > 0 && (
        <div className="overflow-x-auto rounded-card border border-default" tabIndex={0} role="region" aria-label={t("failuresFor", { suite: suiteName(s.suite) })}>
          <table className="w-full text-sm">
            <caption className="sr-only">{t("failuresFor", { suite: suiteName(s.suite) })}</caption>
            <thead className="bg-subtle text-xs text-muted">
              <tr>
                <th scope="col" className="px-3 py-2 text-start font-medium">{t("failure.case")}</th>
                <th scope="col" className="px-3 py-2 text-start font-medium">{t("failure.lang")}</th>
                <th scope="col" className="px-3 py-2 text-start font-medium">{t("failure.expected")}</th>
                <th scope="col" className="px-3 py-2 text-start font-medium">{t("failure.got")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-default">
              {s.failures.map((f, i) => (
                <tr key={`${f.id}-${i}`} className="align-top">
                  <td className="px-3 py-2"><Code>{f.id}</Code></td>
                  <td className="px-3 py-2">{f.lang ? <Code>{f.lang}</Code> : "—"}</td>
                  <td className="px-3 py-2"><Code>{evalValue(f.expected)}</Code></td>
                  <td className="px-3 py-2"><Code>{evalValue(f.got)}</Code></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {failed > s.failures.length && <p className="text-xs text-muted">{t("moreFailures", { shown: n(s.failures.length), total: n(failed) })}</p>}
    </Card>
  );
}
