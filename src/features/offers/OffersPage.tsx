"use client";

/**
 * SCR-ORG-055 Offers (FE-CRM-017): the organization's offer register — staff see every lead's, agents their own
 * leads' (`offers.view_all`; the backend scopes). Summary strip, status tabs, optional lead filter, pages of 20;
 * a row opens its negotiation (SCR-ORG-056) in a drawer. Status, lead, page, the open offer (`offer`) and the
 * new-offer dialog (`new=1`) live in the URL, so the lead page can link straight in.
 */
import type { ColumnDef } from "@tanstack/react-table";
import { HandCoins, Lock, Plus, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge, statusTone } from "@/components/ui/StatusBadge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { formatDate, formatMoney, formatNumber, formatRelative, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import { useLead } from "@/features/leads/api";
import {
  basisPeriod,
  OFFER_STATUSES,
  OFFERS_PAGE_SIZE,
  useLeadNames,
  useOfferSummary,
  useOffers,
  type Offer,
  type OfferQuery,
  type OfferStatus,
} from "./api";
import { OfferDialog, type OfferEditing } from "./OfferDialog";
import { OfferSheet, statusName } from "./OfferSheet";

export function OffersPage({ orgId }: { orgId: string }) {
  const t = useTranslations("offers");
  if (!useCan("offers.view_all")) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  return <OffersScreen orgId={orgId} />;
}

const TABS = ["all", ...OFFER_STATUSES] as const;
type Tab = (typeof TABS)[number];

function parse(sp: URLSearchParams): OfferQuery {
  const page = Number(sp.get("page"));
  const status = sp.get("status");
  return {
    status: (OFFER_STATUSES as readonly string[]).includes(status ?? "") ? (status as OfferStatus) : null,
    lead: sp.get("lead") || null,
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

function OffersScreen({ orgId }: { orgId: string }) {
  const t = useTranslations("offers");
  const tList = useTranslations("leadList");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const orgWide = useCan("leads.view_all");
  const canManage = useCan("offers.manage");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = useMemo(() => parse(new URLSearchParams(searchParams.toString())), [searchParams]);
  const openId = searchParams.get("offer");
  const wantsNew = canManage && searchParams.get("new") === "1";

  const setParams = useCallback(
    (patch: Record<string, string | null>) => {
      const p = new URLSearchParams(searchParams.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v == null) p.delete(k);
        else p.set(k, v);
      }
      const qs = p.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [searchParams, router, pathname],
  );

  const offers = useOffers(orgId, query);
  const summary = useOfferSummary(orgId, query.lead);
  const rows = useMemo(() => offers.data?.items ?? [], [offers.data]);
  const total = offers.data?.total ?? rows.length;
  const pages = Math.max(1, Math.ceil(total / OFFERS_PAGE_SIZE));
  const names = useLeadNames(orgId, rows);
  const filterLead = useLead(orgId, query.lead ?? "", Boolean(query.lead));
  const leadName = (id: string) => names.get(id) ?? (id === query.lead ? (filterLead.data?.name ?? null) : null);

  // Fewer offers than there were (or an old link): the last page there is.
  const beyond = offers.isSuccess && !offers.isPlaceholderData && query.page > pages;
  useEffect(() => {
    if (beyond) setParams({ page: pages > 1 ? String(pages) : null });
  }, [beyond, pages, setParams]);

  const [counterTo, setCounterTo] = useState<Offer | null>(null);
  const editing: OfferEditing = counterTo ? { mode: "counter", offer: counterTo } : wantsNew ? { mode: "new", lead: query.lead } : null;

  const tab: Tab = query.status ?? "all";
  const count = (s: OfferStatus) => summary.data?.[s] ?? 0;
  const closed = count("rejected") + count("withdrawn") + count("expired");

  const money = useCallback((o: Offer) => formatMoney(o.amount, o.currency, { locale, period: basisPeriod(o.basis) }), [locale]);

  const columns = useMemo<ColumnDef<Offer>[]>(
    () => [
      {
        id: "amount",
        header: t("col.amount"),
        enableSorting: false,
        meta: { label: t("col.amount") },
        cell: ({ row: { original: o } }) => (
          <button
            type="button"
            onClick={() => setParams({ offer: o.id })}
            className="whitespace-nowrap font-medium tabular-nums text-default hover:underline focus-visible:outline-2 focus-visible:outline-focus"
            aria-label={t("openNamed", { amount: money(o) })}
          >
            <span dir="ltr">{money(o)}</span>
          </button>
        ),
      },
      {
        id: "lead",
        header: t("col.lead"),
        enableSorting: false,
        meta: { label: t("col.lead") },
        cell: ({ row: { original: o } }) => (
          <Link href={`/w/${orgId}/leads/${encodeURIComponent(o.lead)}`} className="break-words hover:underline">
            <bdi>{leadName(o.lead) ?? t("aLead")}</bdi>
          </Link>
        ),
      },
      {
        id: "listing",
        header: t("col.listing"),
        enableSorting: false,
        meta: { label: t("col.listing") },
        cell: ({ row: { original: o } }) => (o.property ? <bdi className="break-words">{o.property_title || t("aListing")}</bdi> : <span className="text-muted">{t("noListing")}</span>),
      },
      {
        id: "party",
        header: t("col.party"),
        enableSorting: false,
        meta: { label: t("col.party") },
        cell: ({ row: { original: o } }) => <span className="whitespace-nowrap">{t(`party.${o.party === "client" ? "client" : "counterparty"}`)}</span>,
      },
      {
        id: "status",
        header: t("col.status"),
        enableSorting: false,
        meta: { label: t("col.status") },
        cell: ({ row: { original: o } }) => <StatusBadge tone={statusTone("offer", o.status)} label={statusName(t, o.status)} />,
      },
      {
        id: "expires",
        header: t("col.expires"),
        enableSorting: false,
        meta: { label: t("col.expires") },
        cell: ({ row: { original: o } }) =>
          o.status === "open" && o.expires_at ? (
            <span className="whitespace-nowrap">{formatDate(o.expires_at, { locale, timeZone })}</span>
          ) : (
            <span className="text-muted">—</span>
          ),
      },
      {
        id: "created_at",
        header: t("col.recorded"),
        enableSorting: false,
        meta: { label: t("col.recorded") },
        cell: ({ row: { original: o } }) => <span className="whitespace-nowrap">{formatRelative(o.created_at, { locale, timeZone })}</span>,
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- leadName follows `names`
    [t, orgId, locale, timeZone, money, setParams, names, filterLead.data],
  );

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted">{orgWide ? t("subtitleOrg") : t("subtitleOwn")}</p>
        </div>
        {canManage && (
          <Button onClick={() => setParams({ new: "1" })}>
            <Plus aria-hidden className="size-4" />
            {t("new")}
          </Button>
        )}
      </header>

      {/* UX-AUD-112: one row from 640 px (and at 200 % zoom), tighter on a phone, so the offers start on the first screen. */}
      <section aria-label={t("summary.label")} className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <StatTile label={t("summary.open")} className="p-3 sm:p-4" value={formatNumber(count("open"), { locale })} loading={summary.isPending} />
        <StatTile label={t("summary.countered")} className="p-3 sm:p-4" value={formatNumber(count("countered"), { locale })} loading={summary.isPending} />
        <StatTile label={t("summary.accepted")} className="p-3 sm:p-4" value={formatNumber(count("accepted"), { locale })} loading={summary.isPending} />
        <StatTile label={t("summary.closed")} className="p-3 sm:p-4" value={formatNumber(closed, { locale })} hint={t("summary.closedHint")} loading={summary.isPending} />
      </section>

      <Tabs value={tab} onValueChange={(v) => setParams({ status: v === "all" ? null : v, page: null })}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
            <TabsList aria-label={t("tabsLabel")}>
              {TABS.map((v) => (
                <TabsTrigger key={v} value={v}>
                  {v === "all" ? t("tabs.all") : statusName(t, v)}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          {query.lead && (
            <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-default bg-subtle px-2.5 py-1 text-sm">
              <span className="truncate">{t("forLead", { name: leadName(query.lead) ?? t("aLead") })}</span>
              <button type="button" onClick={() => setParams({ lead: null, page: null })} aria-label={t("clearLead")} className="rounded-full p-0.5 hover:bg-muted">
                <X aria-hidden className="size-3.5" />
              </button>
            </span>
          )}
        </div>

        <TabsContent value={tab} className="mt-4 space-y-4">
          <DataTable
            caption={t("tableCaption")}
            data={rows}
            columns={columns}
            getRowId={(o) => o.id}
            loading={offers.isPending || beyond}
            error={offers.error}
            onRetry={() => offers.refetch()}
            empty={
              <EmptyState
                icon={<HandCoins />}
                title={query.status || query.lead ? t("empty.filteredTitle") : t("empty.title")}
                description={query.status || query.lead ? t("empty.filteredBody") : canManage ? t("empty.body") : undefined}
              />
            }
            renderCard={(o) => (
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setParams({ offer: o.id })}
                    className="text-start font-semibold tabular-nums text-default hover:underline focus-visible:outline-2 focus-visible:outline-focus"
                    aria-label={t("openNamed", { amount: money(o) })}
                  >
                    <span dir="ltr">{money(o)}</span>
                  </button>
                  <StatusBadge tone={statusTone("offer", o.status)} label={statusName(t, o.status)} />
                </div>
                <p className="text-sm text-muted">
                  <Link href={`/w/${orgId}/leads/${encodeURIComponent(o.lead)}`} className="hover:underline">
                    <bdi>{leadName(o.lead) ?? t("aLead")}</bdi>
                  </Link>
                  {" · "}
                  {t(`party.${o.party === "client" ? "client" : "counterparty"}`)}
                </p>
                <p className="text-sm text-muted">{o.property ? <bdi>{o.property_title || t("aListing")}</bdi> : t("noListing")}</p>
              </div>
            )}
            className={cn(offers.isFetching && !offers.isPending && "opacity-70 transition-opacity")}
          />

          {!offers.error && !beyond && total > OFFERS_PAGE_SIZE && (
            <nav aria-label={tList("pager.label")} className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted">
                {tList("pager.summary", {
                  from: formatNumber((query.page - 1) * OFFERS_PAGE_SIZE + 1, { locale }),
                  to: formatNumber(Math.min(query.page * OFFERS_PAGE_SIZE, total), { locale }),
                  total: formatNumber(total, { locale }),
                })}
              </p>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={query.page <= 1} onClick={() => setParams({ page: query.page > 2 ? String(query.page - 1) : null })}>
                  {tList("pager.previous")}
                </Button>
                <Button variant="secondary" size="sm" disabled={query.page >= pages} onClick={() => setParams({ page: String(query.page + 1) })}>
                  {tList("pager.next")}
                </Button>
              </div>
            </nav>
          )}
        </TabsContent>
      </Tabs>

      <OfferSheet
        orgId={orgId}
        offerId={openId}
        leadName={leadName}
        canManage={canManage}
        timeZone={timeZone}
        onClose={() => setParams({ offer: null })}
        onCounter={setCounterTo}
      />
      {canManage && (
        <OfferDialog
          orgId={orgId}
          editing={editing}
          timeZone={timeZone}
          onClose={() => {
            setCounterTo(null);
            if (wantsNew) setParams({ new: null });
          }}
          onRecorded={(o) => setParams({ new: null, offer: o.id })}
        />
      )}
    </div>
  );
}
