"use client";

/**
 * `/l/{token}` — a link from a WhatsApp or email message (FBG-014). The token is traded once for a
 * 30-minute session that opens only that page (a viewing, its feedback, a thread), then the page opens.
 * Someone already signed in keeps their full session: it is renewed right after the trade (the trade
 * replaces the access cookie with the one-page one). Used, expired or invalid → sign in normally.
 */
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Surface";
import { api } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { SESSION_QUERY_KEY, useSession } from "@/lib/session/use-session";
import { exchangeLink, safeLinkPath } from "./api";
import { ConsumerFrame } from "./ConsumerFrame";

type State = { kind: "working" } | { kind: "invalid"; reason: "used" | "expired" | "invalid" } | { kind: "failed" };

export function LinkPage({ token }: { token: string }) {
  const t = useTranslations("consumer");
  const router = useRouter();
  const qc = useQueryClient();
  const session = useSession();
  const [state, setState] = useState<State>({ kind: "working" });
  const started = useRef(false); // a token works once: never trade it twice (Strict Mode runs effects twice)
  const settled = !session.isPending;
  const signedIn = !!session.data;

  useEffect(() => {
    if (!settled || started.current) return;
    started.current = true;
    void (async () => {
      try {
        const res = await exchangeLink(token);
        if (signedIn) await api.post("/auth/token/refresh/", {}).catch(() => undefined);
        qc.removeQueries({ queryKey: SESSION_QUERY_KEY });
        router.replace(safeLinkPath(res.path));
      } catch (e) {
        const code = toApiError(e).code;
        if (code === "link_token.used" || code === "link_token.expired" || code === "link_token.invalid") {
          setState({ kind: "invalid", reason: code.slice("link_token.".length) as "used" | "expired" | "invalid" });
        } else {
          setState({ kind: "failed" });
        }
      }
    })();
  }, [settled, signedIn, token, qc, router]);

  if (state.kind === "working") {
    return (
      <ConsumerFrame busy>
        <div className="flex flex-col items-center gap-3 py-16">
          <Loader2 aria-hidden className="size-6 animate-spin text-muted motion-reduce:animate-none" />
          <p role="status" className="text-sm text-muted">
            {t("link.opening")}
          </p>
        </div>
      </ConsumerFrame>
    );
  }
  return (
    <ConsumerFrame>
      <h1 className="text-2xl font-semibold text-default">{state.kind === "invalid" ? t(`link.${state.reason}`) : t("link.failed")}</h1>
      <Alert tone="info" title={state.kind === "invalid" ? t("link.signInHint") : t("link.failedHint")} />
      <Link href={signedIn ? "/" : "/login"} className={buttonClasses("primary")}>
        {signedIn ? t("link.home") : t("signIn")}
      </Link>
    </ConsumerFrame>
  );
}
