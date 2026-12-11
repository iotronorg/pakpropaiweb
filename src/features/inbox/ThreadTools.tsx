"use client";

/**
 * FE-WA-005 the rest of SCR-ORG-022, an enquiry thread in the inbox: sharing our contact details (while both
 * sides share, names, numbers and photos show), reporting the conversation, and blocking the person.
 */
import { MoreHorizontal, Phone } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/DropdownMenu";
import { IconButton } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { ThreadReportDialog } from "@/features/consumer/ThreadReport";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatPhone } from "@/lib/format";
import type { Thread } from "./api";
import { useBlockPerson, useThreadSharing } from "./reply-api";

export function SharingBar({ orgId, thread }: { orgId: string; thread: Thread }) {
  const t = useTranslations("inbox");
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const sharing = useThreadSharing(orgId, thread.id);
  const [confirm, setConfirm] = useState(false);
  const phone = thread.contacts_shared ? thread.counterpart.phone : null;
  const canShare = thread.status === "open" && !thread.blocked;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-default bg-surface px-4 py-2 text-xs text-muted">
      <p className="min-w-0 flex-1 basis-48" role="status">
        {thread.contacts_shared ? t("thread.both") : thread.sharing ? t("thread.mine") : t("notShared")}
      </p>
      {phone && (
        <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 font-medium text-brand-fg underline">
          <Phone aria-hidden className="size-3.5" />
          <bdi dir="ltr">{formatPhone(phone)}</bdi>
        </a>
      )}
      {thread.sharing ? (
        <Button
          variant="ghost"
          size="sm"
          loading={sharing.isPending}
          onClick={() => sharing.mutate(false, { onError: (e) => toast({ tone: "error", title: t("reply.failed"), description: errorMessage(e) }) })}
        >
          {t("thread.stop")}
        </Button>
      ) : (
        canShare && (
          <Button variant="secondary" size="sm" onClick={() => setConfirm(true)}>
            {t("thread.share")}
          </Button>
        )
      )}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t("thread.shareTitle")}
        description={thread.kind === "organization" ? t("thread.shareBody") : t("thread.shareBodyOwn")}
        confirmLabel={t("thread.shareConfirm")}
        cancelLabel={t("thread.cancel")}
        onConfirm={() => sharing.mutateAsync(true)}
      />
    </div>
  );
}

export function ThreadMenu({ orgId, thread }: { orgId: string; thread: Thread }) {
  const t = useTranslations("inbox.thread");
  const c = useTranslations("consumer.thread.report");
  const toast = useToast();
  const block = useBlockPerson(orgId, thread.id);
  const [dialog, setDialog] = useState<"report" | "block" | "unblock" | null>(null);
  const shut = (open: boolean) => !open && setDialog(null);
  // From the dialog, not the thread: the thread changes before the dialog closes.
  const undo = dialog === "unblock";
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton aria-label={t("more")}>
            <MoreHorizontal aria-hidden className="size-5" />
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setDialog("report")}>{t("report")}</DropdownMenuItem>
          {/* The platform's own threads have nobody to block (backend `cannot_block`). */}
          {thread.kind !== "platform" && (
            <DropdownMenuItem destructive={!thread.blocked} onSelect={() => setDialog(thread.blocked ? "unblock" : "block")}>
              {thread.blocked ? t("unblock") : t("block")}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <ThreadReportDialog threadId={thread.id} body={t("reportBody")} open={dialog === "report"} onOpenChange={shut} onDone={() => toast({ tone: "success", title: c("sent") })} />
      <ConfirmDialog
        open={dialog === "block" || undo}
        onOpenChange={shut}
        destructive={!undo}
        title={undo ? t("unblockTitle") : t("blockTitle")}
        description={undo ? t("unblockBody") : t("blockBody")}
        confirmLabel={undo ? t("unblock") : t("blockConfirm")}
        cancelLabel={t("cancel")}
        onConfirm={async () => {
          await block.mutateAsync(!undo);
          toast({ tone: "success", title: undo ? t("unblockDone") : t("blockDone") });
        }}
      />
    </>
  );
}
