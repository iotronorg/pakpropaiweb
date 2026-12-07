"use client";

/**
 * `/viewings/{id}` and `/viewings/{id}/feedback` serve two people. The visitor (the viewing is theirs:
 * `viewings/{id}/` answers) gets the consumer page (SCR-PUB-012/013); anyone else is a professional
 * following a link, handed to the link resolver (SCR-PUB-010), which opens it in their workspace.
 */
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Alert } from "@/components/ui/Surface";
import { LinkResolverPage } from "@/features/links";
import { useSession } from "@/lib/session/use-session";
import { useOwnViewing } from "./api";
import { ConsumerFrame, ConsumerLoading } from "./ConsumerFrame";
import { FeedbackPage } from "./FeedbackPage";
import { ViewingPage } from "./ViewingPage";

export function ViewingEntry({ id, page }: { id: string; page: "viewing" | "feedback" }) {
  const t = useTranslations("consumer");
  const router = useRouter();
  const pathname = usePathname();
  const session = useSession();
  const signedOut = session.isSuccess && session.data === null;
  const own = useOwnViewing(id, !!session.data);

  useEffect(() => {
    if (signedOut) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [signedOut, pathname, router]);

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
        <Alert tone="info" title={t("linkScope.title")}>
          {t("linkScope.body")}
        </Alert>
        <Link href={`/login?next=${encodeURIComponent(pathname)}`} className={buttonClasses("primary")}>
          {t("signIn")}
        </Link>
      </ConsumerFrame>
    );
  }
  return page === "viewing" ? <ViewingPage viewing={answer.viewing} at={answer.at} /> : <FeedbackPage viewing={answer.viewing} at={answer.at} />;
}
