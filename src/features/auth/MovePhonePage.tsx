"use client";

/**
 * UX-J12 move two-step verification to a new phone (owner decision 2026-12-18) at /account/security/mfa/move:
 * a code from the app or one recovery code → scan with the new phone and enter its first code → new recovery
 * codes. The old phone keeps working until the new one is confirmed; every other device is then signed out.
 */
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Alert, Card } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { SESSION_QUERY_KEY, useSession } from "@/lib/session/use-session";
import { SUPPORT_WHATSAPP } from "@/lib/support";
import { ErrorBox, RecoveryCodesReveal, ScanStep, type FlowError } from "./EnrolFlow";
import { AccountSubPage } from "./MfaSetupPage";
import { confirmMovePhone, MFA_STATUS_KEY, mfaLimits, startMovePhone, type MfaSetup } from "./mfa-api";
import { cleanAnyCode, SupportLink } from "./parts";

export function MovePhonePage() {
  const t = useTranslations("mfaSetup");
  const errorMessage = useErrorMessage();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const { data: session } = useSession();
  const codeRef = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState<MfaSetup | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<FlowError | null>(null);
  if (!session) return null;

  /** True when the code itself was refused. */
  function fail(e: unknown, wrong: string): boolean {
    const { status } = toApiError(e);
    if (status === 400) {
      setError({ title: t("errors.wrongTitle"), body: wrong });
      return true;
    }
    if (status === 409) {
      setSetup(null);
      setError({ title: t("move.tooLongTitle"), body: t("move.tooLong") });
    } else if (status === 429) {
      setError({ title: t("errors.lockedTitle"), body: t("errors.locked", { minutes: mfaLimits(e).minutes ?? 15 }) });
    } else setError({ title: t("errors.genericTitle"), body: errorMessage(e) });
    return false;
  }

  async function start() {
    if (code.trim().length < 6 || busy) return;
    setBusy(true);
    setError(null);
    try {
      setSetup(await startMovePhone(code.trim()));
      setCode("");
      void qc.invalidateQueries({ queryKey: MFA_STATUS_KEY }); // a recovery code may have been used
    } catch (e) {
      if (fail(e, t("move.wrong"))) {
        setCode("");
        codeRef.current?.focus();
      }
    } finally {
      setBusy(false);
    }
  }

  async function confirm(first: string): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      setCodes((await confirmMovePhone(first)).recovery_codes);
      return false;
    } catch (e) {
      return fail(e, t("errors.wrong"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountSubPage title={t("move.title")} subtitle={t("move.subtitle")}>
      {codes ? (
        <RecoveryCodesReveal
          codes={codes}
          account={session.user.email || session.user.phone}
          doneLabel={t("done")}
          onDone={() => {
            void qc.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
            void qc.invalidateQueries({ queryKey: MFA_STATUS_KEY });
            toast({ title: t("move.doneToast"), tone: "success" });
            router.push("/account/security");
          }}
        />
      ) : setup ? (
        <ScanStep setup={setup} busy={busy} error={error} onConfirm={confirm} />
      ) : !session.mfaEnabled ? (
        <Alert tone="info" title={t("regen.offTitle")}>
          <p>{t("move.offBody")}</p>
          <Link href="/account/security/mfa/setup" className={buttonClasses("secondary", "sm", "mt-3")}>
            {t("title")}
          </Link>
        </Alert>
      ) : (
        <Card>
          <form
            noValidate
            className="space-y-4 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              void start();
            }}
          >
            <h2 className="text-base font-semibold text-default">{t("move.checkTitle")}</h2>
            <p className="text-sm text-muted">{t("move.checkBody")}</p>
            <Field label={t("move.codeLabel")} helper={t("move.codeHelp")}>
              <Input
                ref={codeRef}
                size="lg"
                dir="ltr"
                autoFocus
                autoComplete="one-time-code"
                autoCapitalize="none"
                spellCheck={false}
                className="max-w-[16rem]"
                inputClassName="font-mono"
                value={code}
                onChange={(e) => setCode(cleanAnyCode(e.target.value))}
              />
            </Field>
            <ErrorBox error={error} />
            <Button type="submit" loading={busy} disabled={code.trim().length < 6}>
              {t("move.next")}
            </Button>
            <div className="space-y-2 border-t border-default pt-4 sm:max-w-sm">
              <p className="text-[13px] text-muted">{SUPPORT_WHATSAPP ? t("move.lost") : t("move.lostNoNumber")}</p>
              <SupportLink>{t("move.contactSupport")}</SupportLink>
            </div>
          </form>
        </Card>
      )}
    </AccountSubPage>
  );
}
