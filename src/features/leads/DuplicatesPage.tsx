"use client";

/**
 * SCR-ORG-014 Duplicate leads (FE-CRM-018) at /w/[orgId]/leads/duplicates — people with more than one lead in this
 * organization, and merging two of them (`leads.merge`: owner, org admin, team manager, CRM operator).
 *
 * A merge moves everything to the kept lead and deletes the other one for good (see duplicates.ts). The dialog shows
 * both leads side by side. Same idea as the console's page (FE-ADMIN-020).
 */
import { ArrowLeft, Copy, Lock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { Skeleton, SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge, statusTone } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { useStageName } from "@/lib/labels";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDate, formatDateTime, formatNumber, formatPhone, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { leadHref, useLead } from "./api";
import { useDuplicates, useMergeLeads, type DuplicateLead, type DuplicateLeadGroup } from "./duplicates";

/** The backend sends every group at once; show them in parts. */
const SHOWN = 20;

export function DuplicatesPage({ orgId }: { orgId: string }) {
  const t = useTranslations("leadDuplicates");
  if (!useCan("leads.merge")) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  return <DuplicatesScreen orgId={orgId} />;
}

function DuplicatesScreen({ orgId }: { orgId: string }) {
  const t = useTranslations("leadDuplicates");
  const locale = useLocale() as AppLocale;
  const q = useDuplicates(orgId);
  const [shown, setShown] = useState(SHOWN);
  const [merging, setMerging] = useState<DuplicateLeadGroup | null>(null);
  const groups = q.data?.results ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">
      <header>
        <Link href={`/w/${orgId}/leads`} className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-default hover:underline">
          <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
          {t("back")}
        </Link>
        <h1 className="mt-2 text-2xl font-semibold text-default">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </header>

      {q.isPending ? (
        <SkeletonRows rows={6} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState icon={<Copy />} title={t("empty.title")} description={t("empty.body")} />
      ) : (
        <>
          <p className="text-sm text-muted">{t("count", { count: groups.length, shown: formatNumber(groups.length, { locale }) })}</p>
          <ul className="space-y-4">
            {groups.slice(0, shown).map((g) => (
              <li key={g.normalized_phone}>
                <GroupCard orgId={orgId} group={g} onMerge={() => setMerging(g)} />
              </li>
            ))}
          </ul>
          {groups.length > shown && (
            <Button variant="secondary" onClick={() => setShown((n) => n + SHOWN)}>
              {t("more")}
            </Button>
          )}
        </>
      )}
      {merging && <MergeDialog orgId={orgId} group={merging} onClose={() => setMerging(null)} />}
    </div>
  );
}

/** Kept left-to-right (LRI … PDI) inside Arabic and Urdu sentences. */
const phoneOf = (g: DuplicateLeadGroup) => `\u2066${formatPhone(g.leads[0]?.phone || g.normalized_phone)}\u2069`;

/** "New", "Buy" …; an unknown value shows as sent. */
function useLabels() {
  const t = useTranslations("lead");
  return {
    status: (v: string) => (t.has(`status.${v}`) ? t(`status.${v}` as "status.new") : v),
    intent: (v: string | null | undefined) => (!v ? t("unknown") : t.has(`intents.${v}`) ? t(`intents.${v}` as "intents.buy") : v),
  };
}

function useDates() {
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  return {
    day: (iso: string) => formatDate(iso, { locale, timeZone }),
    full: (iso: string) => formatDateTime(iso, { locale, timeZone }),
  };
}

function GroupCard({ orgId, group, onMerge }: { orgId: string; group: DuplicateLeadGroup; onMerge: () => void }) {
  const t = useTranslations("leadDuplicates");
  const labels = useLabels();
  const dates = useDates();
  const phone = phoneOf(group);
  return (
    <Card className="p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-default">
          <bdi dir="ltr">{phone}</bdi>
          <span className="ms-2 text-sm font-normal text-muted">{t("leads", { count: group.leads.length })}</span>
        </h2>
        <Button size="sm" variant="secondary" onClick={onMerge} aria-label={t("mergeNamed", { phone })}>
          {t("merge")}
        </Button>
      </div>
      <ul className="divide-y divide-default">
        {group.leads.map((l, i) => (
          <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
            <Link
              href={leadHref(orgId, l.id)}
              aria-label={t("openN", { n: i + 1, phone })}
              className="font-medium text-brand-fg underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-focus"
            >
              {t("leadN", { n: i + 1 })}
            </Link>
            <StatusBadge tone={statusTone("lead", l.status)} label={labels.status(l.status)} />
            <span className="text-muted">{labels.intent(l.intent)}</span>
            <time dateTime={l.created_at} title={dates.full(l.created_at)} className="text-muted">
              {t("added", { date: dates.day(l.created_at) })}
            </time>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function MergeDialog({ orgId, group, onClose }: { orgId: string; group: DuplicateLeadGroup; onClose: () => void }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("leadDuplicates.dialog");
  const tu = useTranslations("ui");
  const tPage = useTranslations("leadDuplicates");
  const toast = useToast();
  const labels = useLabels();
  const dates = useDates();
  const merge = useMergeLeads(orgId);
  // A live refresh may replace the list behind the dialog; the dialog keeps the group it was opened with.
  const [keep, setKeep] = useState(group.leads[0]!.id);
  const [drop, setDrop] = useState(group.leads[1]!.id);
  const [failure, setFailure] = useState<string | null>(null);
  const kept = useLead(orgId, keep);
  const dropped = useLead(orgId, drop);
  const readError = kept.error ?? dropped.error;
  const ready = !readError && Boolean(kept.data && dropped.data);

  const options = group.leads.map((l: DuplicateLead, i) => ({
    value: l.id,
    label: t("option", { n: i + 1, status: labels.status(l.status), date: dates.day(l.created_at) }),
  }));
  function choose(side: "keep" | "drop", id: string) {
    setFailure(null);
    if (side === "keep") {
      setKeep(id);
      // Two leads: choosing one to keep settles the other.
      if (id === drop) setDrop(keep);
    } else {
      setDrop(id);
      if (id === keep) setKeep(drop);
    }
  }

  function confirm() {
    setFailure(null);
    merge.mutateAsync({ keep, drop }).then(
      (r) => {
        const withdrawn = r?.transferred?.offers_withdrawn ?? 0;
        toast({
          tone: "success",
          title: t("done", { moved: typeof r?.messages_transferred === "number" ? r.messages_transferred : 0 }),
          description: withdrawn > 0 ? t("withdrawn", { count: withdrawn }) : undefined,
        });
        onClose();
      },
      (e) => {
        const status = toApiError(e).status;
        setFailure(status === 404 ? t("gone") : status === 403 ? t("forbidden") : errorMessage(e));
      },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !merge.isPending && onClose()}>
      <DialogContent
        size="lg"
        title={t("title", { phone: phoneOf(group) })}
        description={t("body")}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={merge.isPending}>
              {tu("cancel")}
            </Button>
            <Button variant="danger" onClick={confirm} loading={merge.isPending} disabled={!ready}>
              {t("confirm")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("keep")}>
              <Select value={keep} disabled={merge.isPending} onValueChange={(v) => choose("keep", v)} options={options} />
            </Field>
            <Field label={t("drop")}>
              <Select value={drop} disabled={merge.isPending} onValueChange={(v) => choose("drop", v)} options={options} />
            </Field>
          </div>
          {readError ? (
            <ErrorState
              error={readError}
              onRetry={() => {
                if (kept.error) void kept.refetch();
                if (dropped.error) void dropped.refetch();
              }}
            />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Side title={t("keepSide")} q={kept} />
                <Side title={t("dropSide")} q={dropped} />
              </div>
              <div className="space-y-1 text-sm text-muted">
                <p>{t("moves")}</p>
                <p>{t("offerRule")}</p>
              </div>
            </>
          )}
          <div aria-live="polite">{failure && <Alert tone="danger" title={tPage("failed")}>{failure}</Alert>}</div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** One lead's facts, enough to tell the two apart. */
function Side({ title, q }: { title: string; q: ReturnType<typeof useLead> }) {
  const t = useTranslations("lead");
  const stageName = useStageName();
  const labels = useLabels();
  const dates = useDates();
  const lead = q.data;
  const rows: Array<[string, ReactNode]> = lead
    ? [
        [t("stage"), lead.stage ? <bdi>{stageName(lead.stage)}</bdi> : t("noStage")],
        [t("statusLabel"), labels.status(lead.status)],
        [t("intent"), labels.intent(lead.intent)],
        [t("agent"), lead.assigned_agent_name ? <bdi>{lead.assigned_agent_name}</bdi> : t("unassigned")],
        [t("created"), dates.day(lead.created_at)],
        [t("lastContact"), lead.last_contacted_at ? dates.day(lead.last_contacted_at) : t("never")],
      ]
    : [];
  return (
    <Card className="min-w-0 p-3">
      <h3 className="text-xs font-medium text-muted">{title}</h3>
      {lead ? (
        <>
          <p className="mt-0.5 truncate text-sm font-semibold text-default">
            {lead.name ? <bdi>{lead.name}</bdi> : t("unnamed")}
            {lead.intent_score != null && <span className="ms-2 font-normal text-muted">{t("score", { score: lead.intent_score })}</span>}
          </p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted">{k}</dt>
                <dd className="min-w-0 truncate text-default">{v}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <Skeleton className="mt-2 h-28 w-full" />
      )}
    </Card>
  );
}
