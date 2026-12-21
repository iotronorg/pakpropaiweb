import { LegacyRedirect } from "@/components/layout/LegacyRedirect";
import { NotificationsInbox } from "@/components/notifications/NotificationsInbox";

function OrgNotificationsPage() {
  return <NotificationsInbox />;
}

/** FE-LEG-001 (owner 2026-12-11): the /w notifications page replaces this page for members of an organization. */
export default function OrgNotificationsPageRoute() {
  return (
    <LegacyRedirect to={(orgId) => `/w/${orgId}/notifications`}>
      <OrgNotificationsPage />
    </LegacyRedirect>
  );
}
