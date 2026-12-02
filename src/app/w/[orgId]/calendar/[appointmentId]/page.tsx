import { redirect } from "next/navigation";

/** SCR-ORG-042 link (`/w/{org}/calendar/{id}`): the calendar with that appointment's drawer open. */
export default async function OrgAppointment({ params }: { params: Promise<{ orgId: string; appointmentId: string }> }) {
  const { orgId, appointmentId } = await params;
  redirect(`/w/${encodeURIComponent(orgId)}/calendar?open=${encodeURIComponent(appointmentId)}`);
}
