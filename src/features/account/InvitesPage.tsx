"use client";

/**
 * SCR-ACC-008 Invitations (FE-ACC-002) at /account/invites. Any signed-in account sees its open
 * organization invites and accepts or declines them. Accepting refreshes the session (the organization
 * appears in the switcher) and offers to open the new workspace.
 */
import { Building2, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Card } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDate, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { useMyInvites, useRespondInvite, type MyInvite } from "./invites-api";

export function InvitesPage() {
  const t = useTranslations("accountInvites");
  const q = useMyInvites();
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
          <Mail aria-hidden className="size-6 text-muted" />
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </header>
      {q.isPending ? (
        <SkeletonRows rows={3} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} variant="page" />
      ) : q.data.length === 0 ? (
        <EmptyState icon={<Mail />} title={t("empty")} description={t("emptyBody")} />
      ) : (
        <ul className="space-y-3">
          {q.data.map((inv) => (
            <li key={inv.id}>
              <InviteCard invite={inv} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function InviteCard({ invite }: { invite: MyInvite }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("accountInvites");
  const tRole = useTranslations("workspace.orgRole");
  const tEmp = useTranslations("teamPage.employment");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const router = useRouter();
  const toast = useToast();
  const respond = useRespondInvite();
  const [declining, setDeclining] = useState(false);
  const role = tRole.has(invite.role) ? tRole(invite.role) : invite.role;
  const expires = formatDate(invite.expires_at, { locale, timeZone: session?.timeZone ?? undefined });

  function accept() {
    respond.mutateAsync({ id: invite.id, accept: true }).then(
      () => {
        toast({ tone: "success", title: t("joined", { org: invite.organization_name }) });
        router.push(`/w/${invite.organization_id}`);
      },
      // A toast, not an inline message: a voided invite (409) leaves the list, and the card with it.
      (e) => {
        const err = toApiError(e);
        const description =
          err.code === "billing.agent_seats_full" ? t("noSeat", { org: invite.organization_name }) : err.status === 409 ? t("noLongerValid") : errorMessage(e);
        toast({ tone: "error", title: t("failed"), description });
      },
    );
  }

  return (
    <Card>
      <div className="space-y-3 p-4">
        <div className="flex items-start gap-3">
          <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-card bg-subtle text-muted">
            <Building2 className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-default">
              <bdi>{invite.organization_name}</bdi>
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
              <StatusBadge tone="info" label={role} />
              <span>{tEmp.has(invite.employment_type) ? tEmp(invite.employment_type) : invite.employment_type}</span>
            </p>
            <p className="mt-1 text-xs text-muted">
              {invite.invited_by_name
                ? t.rich("meta", { by: () => <bdi>{invite.invited_by_name}</bdi>, expires })
                : t("metaNoBy", { expires })}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={respond.isPending} onClick={() => setDeclining(true)}>
            {t("decline")}
          </Button>
          <Button loading={respond.isPending && respond.variables?.accept === true} disabled={respond.isPending} onClick={accept}>
            {t("accept")}
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={declining}
        onOpenChange={setDeclining}
        title={t("declineTitle", { org: invite.organization_name })}
        description={t("declineBody")}
        confirmLabel={t("decline")}
        cancelLabel={t("cancel")}
        destructive
        onConfirm={() =>
          respond.mutateAsync({ id: invite.id, accept: false }).then(() => toast({ tone: "success", title: t("declined", { org: invite.organization_name }) }))
        }
      />
    </Card>
  );
}
