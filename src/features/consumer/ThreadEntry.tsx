"use client";

/**
 * `/threads/{id}` serves two people (like `/viewings/{id}`, FE-ADR-050). The person who asked
 * (`threads/{id}/` answers with `side: user`) gets the consumer thread (SCR-PUB-015); a responder or
 * anyone else goes to the link resolver (SCR-PUB-010), which opens the thread in their workspace inbox
 * or says it isn't available. Signed out, or with a one-page session for another page: the link
 * sign-in (SCR-PUB-016).
 */
import { ErrorState } from "@/components/ui/ErrorState";
import { LinkResolverPage } from "@/features/links";
import { useSession } from "@/lib/session/use-session";
import { ConsumerFrame, ConsumerLoading } from "./ConsumerFrame";
import { LinkSignIn } from "./LinkSignIn";
import { useOwnThread } from "./thread-api";
import { ThreadPage } from "./ThreadPage";

export function ThreadEntry({ id }: { id: string }) {
  const session = useSession();
  const signedOut = session.isSuccess && session.data === null;
  const own = useOwnThread(id, !!session.data);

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
  if (answer.kind === "not_mine") return <LinkResolverPage kind="thread" id={id} />;
  if (answer.kind === "link_scope") {
    return (
      <ConsumerFrame>
        <LinkSignIn reason="link_scope" />
      </ConsumerFrame>
    );
  }
  return <ThreadPage thread={answer.thread} />;
}
