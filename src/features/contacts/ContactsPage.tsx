"use client";

/**
 * SCR-ORG-050 Contacts (FE-CRM-015): one row per person among the caller's leads, the newest lead first.
 * Search, tag and page live in the URL. A tag is chosen from the tags in use (backend session 51, FBG-155) or by
 * pressing it in a row (the only way on an older backend). Consent shows as "Phone not shared".
 */
import type { ColumnDef } from "@tanstack/react-table";
import { Lock, Search, Tag, UsersRound, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { formatNumber, formatPhone, formatRelative, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import { Select } from "@/components/ui/Select";
import { CONTACTS_PAGE_SIZE, contactHref, useContactTags, useContacts, type ContactQuery, type ContactRow } from "./api";

export function ContactsPage({ orgId }: { orgId: string }) {
  const allowed = useCan("contacts.view");
  const t = useTranslations("contacts");
  if (!allowed) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  return <ContactsScreen orgId={orgId} />;
}

function parse(sp: URLSearchParams): ContactQuery {
  const page = Number(sp.get("page"));
  return { search: (sp.get("q") ?? "").trim().slice(0, 100), tag: sp.get("tag") ?? "", page: Number.isInteger(page) && page > 0 ? page : 1 };
}

function ContactsScreen({ orgId }: { orgId: string }) {
  const t = useTranslations("contacts");
  const tList = useTranslations("leadList");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const orgWide = useCan("leads.view_all");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = useMemo(() => parse(new URLSearchParams(searchParams.toString())), [searchParams]);

  // Any change except paging returns to page 1.
  const update = useCallback(
    (patch: Partial<ContactQuery>) => {
      const next = { ...query, page: 1, ...patch };
      const qs = new URLSearchParams();
      if (next.search) qs.set("q", next.search);
      if (next.tag) qs.set("tag", next.tag);
      if (next.page > 1) qs.set("page", String(next.page));
      router.replace(qs.size ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [query, router, pathname],
  );

  const [search, setSearch] = useState(query.search);
  const [sent, setSent] = useState(query.search);
  // URL → box when it changes elsewhere (clear, back button).
  const [seen, setSeen] = useState(query.search);
  if (seen !== query.search) {
    setSeen(query.search);
    // Our own change arriving: leave what has been typed since.
    if (query.search !== sent) setSearch(query.search);
  }
  // Box → URL after typing pauses.
  useEffect(() => {
    if (search.trim() === query.search) return;
    const id = setTimeout(() => {
      setSent(search.trim());
      update({ search: search.trim() });
    }, 350);
    return () => clearTimeout(id);
  }, [search, query.search, update]);

  const contacts = useContacts(orgId, query);
  const rows = contacts.data?.items ?? [];
  const tags = useContactTags(orgId);
  // FBG-155: a backend from session 51 on sends each person's newest message.
  const withMessages = rows.some((r) => r.last_message_at !== undefined);
  const total = contacts.data?.total ?? rows.length;
  const pages = Math.max(1, Math.ceil(total / CONTACTS_PAGE_SIZE));
  const filtered = Boolean(query.search || query.tag);

  // Fewer people than there were (or an old link): go to the last page there is.
  const beyond = contacts.isSuccess && !contacts.isPlaceholderData && query.page > pages;
  useEffect(() => {
    if (beyond) update({ page: pages });
  }, [beyond, pages, update]);

  const columns = useMemo<ColumnDef<ContactRow>[]>(
    () => [
      {
        id: "name",
        header: t("col.person"),
        enableSorting: false,
        meta: { label: t("col.person") },
        cell: ({ row }) => <Person row={row.original} orgId={orgId} />,
      },
      {
        id: "leads",
        header: t("col.leads"),
        enableSorting: false,
        meta: { label: t("col.leads") },
        cell: ({ row }) => <span className="whitespace-nowrap">{t("leads", { count: row.original.leads, open: row.original.open_leads })}</span>,
      },
      {
        id: "tags",
        header: t("col.tags"),
        enableSorting: false,
        meta: { label: t("col.tags") },
        cell: ({ row }) => <Tags row={row.original} onPick={(tag) => update({ tag })} />,
      },
      {
        id: "last_lead_at",
        header: t("col.lastLead"),
        enableSorting: false,
        meta: { label: t("col.lastLead") },
        cell: ({ row }) => <span className="whitespace-nowrap">{formatRelative(row.original.last_lead_at, { locale, timeZone })}</span>,
      },
      ...(withMessages
        ? [
            {
              id: "last_message_at",
              header: t("col.lastMessage"),
              enableSorting: false,
              meta: { label: t("col.lastMessage") },
              cell: ({ row: { original: r } }: { row: { original: ContactRow } }) =>
                r.last_message_at ? <span className="whitespace-nowrap">{formatRelative(r.last_message_at, { locale, timeZone })}</span> : <span className="text-muted">{t("never")}</span>,
            } satisfies ColumnDef<ContactRow>,
          ]
        : []),
      {
        id: "last_contacted_at",
        header: t("col.lastContact"),
        enableSorting: false,
        meta: { label: t("col.lastContact") },
        cell: ({ row: { original: r } }) =>
          r.last_contacted_at ? <span className="whitespace-nowrap">{formatRelative(r.last_contacted_at, { locale, timeZone })}</span> : <span className="text-muted">{t("never")}</span>,
      },
    ],
    [t, orgId, locale, timeZone, update, withMessages],
  );

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 md:p-6">
      <header>
        <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted">{orgWide ? t("subtitleOrg") : t("subtitleOwn")}</p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="search"
          aria-label={t("search")}
          placeholder={t("searchPlaceholder")}
          maxLength={100}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            setSent(search.trim());
            update({ search: search.trim() });
          }}
          startAdornment={<Search aria-hidden className="size-4" />}
          className="w-full sm:w-80"
        />
        {tags.data && tags.data.length > 0 && (
          // FBG-155: choose from the tags in use (a tag in the address that is no longer used stays offered).
          <Select
            aria-label={t("tagFilter")}
            placeholder={t("tagFilter")}
            value={query.tag || undefined}
            onValueChange={(tag) => update({ tag })}
            options={[
              ...(query.tag && !tags.data.some((x) => x.tag === query.tag) ? [{ value: query.tag, label: query.tag }] : []),
              ...tags.data.map((x) => ({ value: x.tag, label: t("tagOption", { tag: x.tag, count: x.contacts }) })),
            ]}
            className="w-full sm:w-56"
          />
        )}
        {query.tag && (
          <Button variant="secondary" size="sm" onClick={() => update({ tag: "" })} aria-label={t("clearTag", { tag: query.tag })} className="max-w-full">
            <Tag aria-hidden className="size-4 shrink-0" />
            <bdi className="truncate">{query.tag}</bdi>
            <X aria-hidden className="size-4 shrink-0" />
          </Button>
        )}
      </div>

      <DataTable
        caption={t("tableCaption")}
        data={rows}
        columns={columns}
        getRowId={(r) => r.id}
        loading={contacts.isPending || beyond}
        error={contacts.error}
        onRetry={() => contacts.refetch()}
        empty={
          filtered ? (
            <EmptyState
              icon={<Search />}
              title={t("empty.filteredTitle")}
              description={t("empty.filteredBody")}
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch("");
                    update({ search: "", tag: "" });
                  }}
                >
                  {t("empty.clear")}
                </Button>
              }
            />
          ) : (
            <EmptyState icon={<UsersRound />} title={t("empty.title")} description={orgWide ? t("empty.body") : t("empty.bodyOwn")} />
          )
        }
        renderCard={(r) => (
          <div className="relative space-y-1.5">
            <Person row={r} orgId={orgId} stretch />
            <p className="text-sm text-muted">
              {t("leads", { count: r.leads, open: r.open_leads })} · {t("lastLead", { when: formatRelative(r.last_lead_at, { locale, timeZone }) })}
            </p>
            <Tags row={r} onPick={(tag) => update({ tag })} />
          </div>
        )}
        className={cn(contacts.isFetching && !contacts.isPending && "opacity-70 transition-opacity")}
      />

      {!contacts.error && !beyond && total > CONTACTS_PAGE_SIZE && (
        <nav aria-label={tList("pager.label")} className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted">
            {tList("pager.summary", {
              from: formatNumber((query.page - 1) * CONTACTS_PAGE_SIZE + 1, { locale }),
              to: formatNumber(Math.min(query.page * CONTACTS_PAGE_SIZE, total), { locale }),
              total: formatNumber(total, { locale }),
            })}
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={query.page <= 1} onClick={() => update({ page: query.page - 1 })}>
              {tList("pager.previous")}
            </Button>
            <Button variant="secondary" size="sm" disabled={query.page >= pages} onClick={() => update({ page: query.page + 1 })}>
              {tList("pager.next")}
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}

function Person({ row: r, orgId, stretch = false }: { row: ContactRow; orgId: string; stretch?: boolean }) {
  const t = useTranslations("contacts");
  return (
    <div className="min-w-[12rem]">
      <Link
        href={contactHref(orgId, r.id)}
        className={cn("break-words font-medium text-default hover:underline focus-visible:outline-2 focus-visible:outline-focus", stretch && "after:absolute after:inset-0")}
      >
        <bdi>{r.name || t("unnamed")}</bdi>
      </Link>
      <span className="block text-xs text-muted">
        {r.contact_withheld ? t("phoneWithheld") : r.phone ? <span dir="ltr">{formatPhone(r.phone)}</span> : t("noPhone")}
      </span>
    </div>
  );
}

/** The first three; the rest are on the person's page. */
function Tags({ row: r, onPick }: { row: ContactRow; onPick: (tag: string) => void }) {
  const t = useTranslations("contacts");
  if (r.tags.length === 0) return null;
  return (
    <ul className="flex flex-wrap items-center gap-1.5" aria-label={t("tagsOf", { name: r.name || t("unnamed") })}>
      {r.tags.slice(0, 3).map((tag) => (
        <li key={tag} className="max-w-full">
          {/* Above the card's stretched link. */}
          <button
            type="button"
            onClick={() => onPick(tag)}
            aria-label={t("showTag", { tag })}
            className="relative z-[1] inline-flex min-h-6 max-w-[12rem] items-center rounded-control border border-default bg-surface px-2 text-xs text-default hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus"
          >
            <bdi className="truncate">{tag}</bdi>
          </button>
        </li>
      ))}
      {r.tags.length > 3 && <li className="text-xs text-muted">{t("moreTags", { count: r.tags.length - 3 })}</li>}
    </ul>
  );
}
