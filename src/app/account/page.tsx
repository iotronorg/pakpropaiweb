import { redirect } from "next/navigation";

/** `/account` itself (profile, security…) comes with FE-ACC-001; until then it opens the invitations. */
export default function AccountIndex() {
  redirect("/account/invites");
}
