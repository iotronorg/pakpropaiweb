"use client";

/**
 * SCR-ORG-051 Contact (FE-CRM-016): one person. Leads — each opens its lead; Messages — the CRM logs of those leads
 * and the WhatsApp chat in one log, to read: replies are written on a lead. Staff (`leads.view_all`) change the
 * organization's own name for the person and their tags. Notes are kept on the leads: the API has none here.
 */
import { ArrowLeft, Lock, Pencil, Phone, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge, scoreTone, statusTone } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { Tabs, TabsContent, TabsList, TabsTrigger, useTabParam } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { Bubble, MessageLog, oldestFirst, useContactMessages } from "@/features/inbox";
import { leadHref } from "@/features/leads";
import { useStageName } from "@/lib/labels";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDate, formatMoney, formatPhone, formatRelative, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { MAX_NAME, MAX_TAG, MAX_TAGS, useContact, useUpdateContact, type Contact, type ContactLead } from "./api";

const TABS = ["leads", "messages"] as const;

export function ContactPage({ orgId, userId }: { orgId: string; userId: string }) {
  const allowed = useCan("contacts.view");
  const t = useTranslations("contacts");
  if (!allowed) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">
      <Link
        href={`/w/${orgId}/contacts`}
        className="inline-flex min-h-6 items-center gap-1 text-sm text-brand-fg hover:underline focus-visible:outline-2 focus-visible:outline-focus"
      >
        <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
        {t("back")}
      </Link>
      <ContactScreen orgId={orgId} userId={userId} />
    </div>
  );
}

function ContactScreen({ orgId, userId }: { orgId: string; userId: string }) {
  const t = useTranslations("contacts");
  const query = useContact(orgId, userId);
  const canEdit = useCan("leads.view_all");
  const [tab, setTab] = useTabParam(TABS);
  const [editing, setEditing] = useState(false);

  if (query.isPending) return <SkeletonRows rows={8} />;
  if (query.error && !query.data) {
    return toApiError(query.error).kind === "not_found" ? (
      // 404 = missing or not visible; never say which.
      <EmptyState headingLevel={1} icon={<Lock />} title={t("notFound.title")} description={t("notFound.body")} />
    ) : (
      <ErrorState headingLevel={1} error={query.error} onRetry={() => query.refetch()} variant="page" />
    );
  }
  const c = query.data;
  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <div>
            <h1 className="break-words text-2xl font-semibold text-default">{c.name ? <bdi>{c.name}</bdi> : t("unnamed")}</h1>
            {c.account_name && c.account_name !== c.name && (
              <p className="break-words text-sm text-muted">{t.rich("ownName", { name: c.account_name, b: (chunks) => <bdi>{chunks}</bdi> })}</p>
            )}
            <p className="mt-1 text-sm">
              {c.phone ? (
                <a href={`tel:${c.phone}`} dir="ltr" className="inline-flex min-h-6 items-center gap-1 text-brand-fg hover:underline">
                  <Phone aria-hidden className="size-3.5" />
                  {formatPhone(c.phone)}
                </a>
              ) : (
                <span className="text-muted">{c.contact_withheld ? t("phoneWithheld") : t("noPhone")}</span>
              )}
            </p>
          </div>
          {c.tags.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label={t("col.tags")}>
              {c.tags.map((tag) => (
                <li key={tag} className="max-w-full">
                  <Link
                    href={`/w/${orgId}/contacts?tag=${encodeURIComponent(tag)}`}
                    aria-label={t("showTag", { tag })}
                    className="inline-flex min-h-6 max-w-full items-center rounded-control border border-default bg-surface px-2 text-xs text-default hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus"
                  >
                    <bdi className="truncate">{tag}</bdi>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        {canEdit && (
          <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
            <Pencil aria-hidden className="size-4" />
            {t("edit.open")}
          </Button>
        )}
      </header>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label={t("tabsLabel")}>
          {TABS.map((v) => (
            <TabsTrigger key={v} value={v}>
              {t(`tabs.${v}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="leads" className="mt-4">
          <ul className="space-y-3">
            {c.leads.map((lead) => (
              <li key={lead.id}>
                <LeadItem orgId={orgId} lead={lead} />
              </li>
            ))}
          </ul>
        </TabsContent>
        <TabsContent value="messages" className="mt-4">
          <MessagesTab orgId={orgId} userId={userId} active={tab === "messages"} />
        </TabsContent>
      </Tabs>

      {editing && <EditDialog orgId={orgId} contact={c} onClose={() => setEditing(false)} />}
    </>
  );
}

function LeadItem({ orgId, lead: l }: { orgId: string; lead: ContactLead }) {
  const t = useTranslations("contacts");
  const tLead = useTranslations("lead");
  const stageName = useStageName();
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const intent = l.intent && tLead.has(`intents.${l.intent}`) ? tLead(`intents.${l.intent}` as "intents.buy") : null;
  const currency = l.budget_currency;
  const budget =
    currency && (l.budget_min != null || l.budget_max != null)
      ? [l.budget_min, l.budget_max].map((v) => (v != null ? formatMoney(v, currency, { locale, compact: true }) : "…")).join(" – ")
      : null;
  return (
    <Card className="relative space-y-1.5 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="min-w-0 text-base font-semibold text-default">
          <Link
            href={leadHref(orgId, l.id)}
            className="break-words hover:underline after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-focus"
          >
            {intent ?? t("lead.noIntent")}
            {l.location_interest && (
              <>
                {" · "}
                <bdi>{l.location_interest}</bdi>
              </>
            )}
          </Link>
        </h2>
        <div className="flex flex-wrap gap-2">
          {l.score != null && <StatusBadge tone={scoreTone(l.score)} label={tLead("score", { score: l.score })} />}
          <StatusBadge tone={statusTone("lead", l.status)} label={tLead.has(`status.${l.status}`) ? tLead(`status.${l.status}` as "status.new") : l.status} />
        </div>
      </div>
      <p className="text-sm text-muted">
        <bdi>{l.stage ? stageName(l.stage) : tLead("noStage")}</bdi>
        {budget && <> · <span dir="ltr">{budget}</span></>}
        {" · "}
        {l.assigned_agent_name ? <bdi>{l.assigned_agent_name}</bdi> : tLead("unassigned")}
      </p>
      <p className="text-sm text-muted">
        {t("lead.added", { date: formatDate(l.created_at, { locale, timeZone }) })}
        {l.last_contacted_at && <> · {t("lead.contacted", { when: formatRelative(l.last_contacted_at, { locale, timeZone }) })}</>}
      </p>
    </Card>
  );
}

function MessagesTab({ orgId, userId, active }: { orgId: string; userId: string; active: boolean }) {
  const t = useTranslations("contacts");
  // Fetched (and polled) only while the tab is open.
  const log = useContactMessages(orgId, userId, active);
  const messages = useMemo(() => oldestFirst(log.data?.pages), [log.data]);
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted">{t("messagesHint")}</p>
      <Card className="flex max-h-[70dvh] min-h-64 flex-col overflow-hidden bg-canvas">
        <MessageLog
          loading={!active || log.isPending}
          error={log.error}
          onRetry={() => log.refetch()}
          messages={messages}
          older={log.hasNextPage ? { loading: log.isFetchingNextPage, load: () => log.fetchNextPage() } : null}
          render={(m) => <Bubble m={m} />}
        />
      </Card>
    </div>
  );
}

const clean = (s: string) => s.split(/\s+/).filter(Boolean).join(" ");

function EditDialog({ orgId, contact: c, onClose }: { orgId: string; contact: Contact; onClose: () => void }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("contacts.edit");
  const toast = useToast();
  const save = useUpdateContact(orgId, c.id);
  // The API answers one name; the organization's own when it differs from the account's.
  const own = c.name && c.name !== c.account_name ? c.name : "";
  const [name, setName] = useState(own);
  const [tags, setTags] = useState(c.tags);
  const [draft, setDraft] = useState("");
  const [tagError, setTagError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const tagInput = useRef<HTMLInputElement>(null);

  /** The tags with what is typed added, or null (and why) when it can't be. */
  function withDraft(): string[] | null {
    const tag = clean(draft);
    if (!tag || tags.some((x) => x.toLowerCase() === tag.toLowerCase())) return tags;
    if (tags.length >= MAX_TAGS) {
      setTagError(t("tooMany", { max: MAX_TAGS }));
      tagInput.current?.focus();
      return null;
    }
    return [...tags, tag];
  }
  function add() {
    const next = withDraft();
    if (!next) return;
    setTags(next);
    setDraft("");
    setTagError(null);
    tagInput.current?.focus();
  }
  function submit() {
    if (save.isPending) return;
    const next = withDraft();
    if (!next) return;
    const changes: { name?: string; tags?: string[] } = {};
    if (clean(name) !== own) changes.name = clean(name);
    if (next.join("\n") !== c.tags.join("\n")) changes.tags = next;
    if (Object.keys(changes).length === 0) return onClose();
    setFailure(null);
    save.mutate(changes, {
      onSuccess: () => {
        toast({ tone: "success", title: t("saved") });
        onClose();
      },
      onError: (e) => setFailure(errorMessage(e)),
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={t("title")}
        description={t("body")}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button type="submit" form="edit-contact" loading={save.isPending}>
              {t("save")}
            </Button>
          </>
        }
      >
        <form
          id="edit-contact"
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Field label={t("name")} helper={c.account_name ? t.rich("nameHelp", { name: c.account_name, b: (chunks) => <bdi>{chunks}</bdi> }) : undefined}>
            <Input maxLength={MAX_NAME} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="space-y-2">
            <div className="flex items-end gap-2">
              <Field label={t("tag")} error={tagError ?? undefined} className="flex-1">
                <Input
                  ref={tagInput}
                  maxLength={MAX_TAG}
                  autoComplete="off"
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    setTagError(null);
                  }}
                  onKeyDown={(e) => {
                    // Enter adds what is typed; with nothing typed it saves.
                    if (e.key === "Enter" && !e.nativeEvent.isComposing && clean(draft)) {
                      e.preventDefault();
                      add();
                    }
                  }}
                />
              </Field>
              <Button variant="secondary" onClick={add} disabled={!clean(draft)}>
                {t("add")}
              </Button>
            </div>
            {tags.length > 0 && (
              <ul className="flex flex-wrap gap-1.5" aria-label={t("tags")}>
                {tags.map((tag) => (
                  <li key={tag} className="inline-flex max-w-full items-center rounded-control border border-default bg-surface ps-2 text-sm text-default">
                    <bdi className="truncate">{tag}</bdi>
                    <button
                      type="button"
                      aria-label={t("remove", { tag })}
                      onClick={() => {
                        setTags(tags.filter((x) => x !== tag));
                        setTagError(null);
                        tagInput.current?.focus();
                      }}
                      className="inline-flex size-8 shrink-0 items-center justify-center text-muted hover:text-default focus-visible:outline-2 focus-visible:outline-focus"
                    >
                      <X aria-hidden className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {failure && <Alert tone="danger" title={failure} />}
        </form>
      </DialogContent>
    </Dialog>
  );
}
