"use client";

/**
 * `/viewings/{id}` and `/viewings/{id}/feedback` serve two people. The visitor (the viewing is theirs:
 * `viewings/{id}/` answers) gets the consumer page (SCR-PUB-012/013); anyone else is a professional
 * following a link, handed to the link resolver (SCR-PUB-010), which opens it in their workspace.
 * Signed out, or with a one-page session for another page: the link sign-in (SCR-PUB-016, FE-PUB-004).
 */
import { ErrorState } from "@/components/ui/ErrorState";
import { LinkResolverPage } from "@/features/links";
import { useSession } from "@/lib/session/use-session";
import { useOwnViewing } from "./api";
import { ConsumerFrame, ConsumerLoading } from "./ConsumerFrame";
import { FeedbackPage } from "./FeedbackPage";
import { LinkSignIn } from "./LinkSignIn";
import { ViewingPage } from "./ViewingPage";

export function ViewingEntry({ id, page }: { id: string; page: "viewing" | "feedback" }) {
  const session = useSession();
  const signedOut = session.isSuccess && session.data === null;
  const own = useOwnViewing(id, !!session.data);

  if (signedOut) {
    return (
      <ConsumerFrame>
        <LinkSignIn reason="signed_out" />
      </ConsumerFrame>
    );
  }
  if (session.isError || own.isError) {
    return (
      <ConsumerFrame>
        <ErrorState variant="page" error={session.error ?? own.error} onRetry={() => void (session.isError ? session.refetch() : own.refetch())} />
      </ConsumerFrame>
    );
  }
  const answer = own.data;
  if (!answer) return <ConsumerLoading />;
  if (answer.kind === "not_mine") return <LinkResolverPage kind="appointment" id={id} />;
  if (answer.kind === "link_scope") {
    return (
      <ConsumerFrame>
        <LinkSignIn reason="link_scope" />
      </ConsumerFrame>
    );
  }
  return page === "viewing" ? <ViewingPage viewing={answer.viewing} at={answer.at} /> : <FeedbackPage viewing={answer.viewing} at={answer.at} />;
}
