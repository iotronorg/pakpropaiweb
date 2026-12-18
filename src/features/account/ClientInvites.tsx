"use client";

/**
 * UX-AUD-030: open organization invitations on `/client`. A person with no organization (the usual
 * invitee: the WhatsApp notice says "open the app") lands on `/client`, which has no workspace shell and
 * so no InvitesBanner; the invitation could only be found by typing /account/invites. Shown first, with
 * Accept/Decline in place (the same card as the Invitations page); nothing while loading or when none.
 */
import { useTranslations } from "next-intl";
import { ToastProvider } from "@/components/ui/Toast";
import { InviteCard } from "./InvitesPage";
import { useMyInvites } from "./invites-api";

export function ClientInvites() {
  const t = useTranslations("accountInvites.client");
  const q = useMyInvites();
  const list = q.data ?? [];
  if (list.length === 0) return null;
  return (
    <ToastProvider>
      <section aria-labelledby="client-invites" className="space-y-3">
        <div className="space-y-1">
          <h2 id="client-invites" className="text-lg font-semibold text-default">
            {t("title", { count: list.length })}
          </h2>
          <p className="text-sm text-muted">{t("body")}</p>
        </div>
        <ul className="space-y-3">
          {list.map((inv) => (
            <li key={inv.id}>
              <InviteCard invite={inv} />
            </li>
          ))}
        </ul>
      </section>
    </ToastProvider>
  );
}
