"use client";

/**
 * SCR-ACC-005 new recovery codes (FE-AUTH-003) at /account/security/mfa/recovery-codes: needs a current
 * authenticator code (the backend refuses recovery codes here); the old codes stop working at once.
 */
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Alert, Card } from "@/components/ui/Surface";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { useSession } from "@/lib/session/use-session";
import { RecoveryCodesReveal } from "./EnrolFlow";
import { cleanTotp } from "./MfaPage";
import { AccountSubPage } from "./MfaSetupPage";
import { mfaLimits, MFA_STATUS_KEY, regenerateRecoveryCodes } from "./mfa-api";

export function RecoveryCodesPage() {
  const errorMessage = useErrorMessage();
  const t = useTranslations("mfaSetup");
  const router = useRouter();
  const qc = useQueryClient();
  const { data: session } = useSession();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ title: string; body: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  if (!session) return null;

  async function submit() {
    if (code.length !== 6 || busy) return;
    setBusy(true);
    setError(null);
    try {
      setCodes(await regenerateRecoveryCodes(code));
      void qc.invalidateQueries({ queryKey: MFA_STATUS_KEY });
    } catch (e) {
      const err = toApiError(e);
      setCode("");
      setError(
        err.status === 429
          ? { title: t("errors.lockedTitle"), body: t("errors.locked", { minutes: mfaLimits(e).minutes ?? 15 }) }
          : err.status === 400
            ? { title: t("errors.wrongTitle"), body: t("regen.wrong") }
            : { title: t("errors.genericTitle"), body: errorMessage(e) },
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountSubPage title={t("regen.title")} subtitle={t("regen.subtitle")}>
      {!session.mfaEnabled ? (
        <Alert tone="info" title={t("regen.offTitle")}>
          {t("regen.offBody")}
        </Alert>
      ) : codes ? (
        <RecoveryCodesReveal codes={codes} account={session.user.email || session.user.phone} doneLabel={t("done")} onDone={() => router.push("/account/security")} />
      ) : (
        <Card>
          <form
            noValidate
            className="space-y-4 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <Alert tone="warning" title={t("regen.warnTitle")}>
              {t("regen.warn")}
            </Alert>
            <Field label={t("scan.codeLabel")} helper={t("regen.codeHelp")}>
              <Input
                dir="ltr"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                className="max-w-[12rem] text-center font-mono text-lg tracking-[0.4em]"
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(cleanTotp(e.target.value))}
              />
            </Field>
            <div aria-live="polite">{error && <Alert tone="danger" title={error.title}>{error.body}</Alert>}</div>
            <Button type="submit" loading={busy} disabled={code.length !== 6}>
              {t("regen.submit")}
            </Button>
          </form>
        </Card>
      )}
    </AccountSubPage>
  );
}
