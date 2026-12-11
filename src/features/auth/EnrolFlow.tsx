"use client";

/**
 * Authenticator enrolment (SCR-ACC-004 / SCR-AUTH-006, FE-AUTH-003), shared by the signed-in setup page and
 * the forced enrolment at sign-in (`token` = the enrolment challenge). Steps: intro → scan the QR or type
 * the key, enter the first code → recovery codes (shown once; must be acknowledged). See mfa-api.ts for the
 * endpoints. Setup starts on a click, not on mount, so a re-render never replaces the secret being scanned.
 */
import { Check, Copy, Download, KeyRound, Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Choice";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Alert, Card } from "@/components/ui/Surface";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import type { User } from "@/types";
import { cleanTotp } from "./MfaPage";
import { mfaLimits, confirmMfaSetup, groupKey, recoveryCodesFile, startMfaSetup, type MfaSetup } from "./mfa-api";

type Step = { kind: "intro" } | { kind: "scan"; setup: MfaSetup } | { kind: "codes"; codes: string[]; user: User };

export function EnrolFlow({
  token,
  account,
  onDone,
  doneLabel,
  onExpired,
  intro,
}: {
  token?: string;
  account: string;
  onDone: (user: User) => unknown;
  doneLabel: string;
  /** 401 on the challenge (forced flow only). */
  onExpired?: () => void;
  intro?: ReactNode;
}) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("mfaSetup");
  const [step, setStep] = useState<Step>({ kind: "intro" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ title: string; body: string } | null>(null);
  const [code, setCode] = useState("");

  function fail(e: unknown, when: "setup" | "confirm") {
    const err = toApiError(e);
    if (err.status === 401 && onExpired) return onExpired();
    if (err.status === 429) return setError({ title: t("errors.lockedTitle"), body: t("errors.locked", { minutes: mfaLimits(e).minutes ?? 15 }) });
    if (err.status === 400 && when === "confirm") return setError({ title: t("errors.wrongTitle"), body: t("errors.wrong") });
    if (err.status === 400 && when === "setup") return setError({ title: t("errors.alreadyOnTitle"), body: t("errors.alreadyOn") });
    setError({ title: t("errors.genericTitle"), body: errorMessage(e) });
  }

  async function begin() {
    setBusy(true);
    setError(null);
    try {
      setStep({ kind: "scan", setup: await startMfaSetup(token) });
    } catch (e) {
      fail(e, "setup");
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (code.length !== 6 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await confirmMfaSetup(code, token);
      setStep({ kind: "codes", codes: res.recovery_codes, user: res.user });
    } catch (e) {
      setCode("");
      fail(e, "confirm");
    } finally {
      setBusy(false);
    }
  }

  const errorBox = <div aria-live="polite">{error && <Alert tone="danger" title={error.title}>{error.body}</Alert>}</div>;

  if (step.kind === "codes") {
    return <RecoveryCodesReveal codes={step.codes} account={account} doneLabel={doneLabel} onDone={() => onDone(step.user)} />;
  }

  if (step.kind === "intro") {
    return (
      <Card>
        <div className="space-y-4 p-5">
          {intro}
          <ol className="space-y-3 text-sm text-default">
            <li className="flex gap-3">
              <Smartphone aria-hidden className="mt-0.5 size-5 shrink-0 text-muted" />
              <span>{t("intro.app")}</span>
            </li>
            <li className="flex gap-3">
              <KeyRound aria-hidden className="mt-0.5 size-5 shrink-0 text-muted" />
              <span>{t("intro.codes")}</span>
            </li>
          </ol>
          {errorBox}
          <Button className="w-full sm:w-auto" loading={busy} onClick={() => void begin()}>
            {t("intro.start")}
          </Button>
        </div>
      </Card>
    );
  }

  const { setup } = step;
  return (
    <Card>
      <form
        noValidate
        className="space-y-5 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          void confirm();
        }}
      >
        <section aria-labelledby="mfa-scan" className="space-y-3">
          <h2 id="mfa-scan" className="text-base font-semibold text-default">{t("scan.title")}</h2>
          <p className="text-sm text-muted">{t("scan.body")}</p>
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            {/* eslint-disable-next-line @next/next/no-img-element, design-system/no-raw-styles -- a data: URI from the API, nothing to optimise; a QR code needs a white quiet zone in any theme */}
            <img src={setup.qr_png} alt={t("scan.qrAlt")} width={180} height={180} className="size-[180px] rounded-card border border-default bg-white p-1" />
            <div className="min-w-0 flex-1 space-y-2 self-stretch">
              <p className="text-sm text-muted">{t("scan.manual")}</p>
              <div className="flex items-center gap-2">
                <code dir="ltr" className="min-w-0 flex-1 break-words rounded-control bg-subtle px-3 py-2 font-mono text-sm text-default" aria-label={t("scan.keyLabel")}>
                  {groupKey(setup.secret)}
                </code>
                <CopyButton text={setup.secret} label={t("scan.copyKey")} />
              </div>
            </div>
          </div>
        </section>
        <Field label={t("scan.codeLabel")} helper={t("scan.codeHelp")}>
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
        {errorBox}
        <Button type="submit" loading={busy} disabled={code.length !== 6}>
          {t("scan.confirm")}
        </Button>
      </form>
    </Card>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const t = useTranslations("mfaSetup");
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      icon={copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          /* clipboard blocked: the text is on screen to copy by hand */
        }
      }}
    >
      {copied ? t("copied") : label}
    </Button>
  );
}

/** Recovery codes, shown once: copy, download, and "I've saved them" before continuing. */
export function RecoveryCodesReveal({
  codes,
  account,
  doneLabel,
  onDone,
}: {
  codes: string[];
  account: string;
  doneLabel: string;
  onDone: () => unknown;
}) {
  const t = useTranslations("mfaSetup");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Card>
      <div className="space-y-4 p-5">
        <h2 className="text-base font-semibold text-default">{t("codes.title")}</h2>
        <Alert tone="warning" title={t("codes.onceTitle")}>
          {t("codes.once")}
        </Alert>
        <ul dir="ltr" aria-label={t("codes.listLabel")} className="grid grid-cols-2 gap-2 rounded-card bg-subtle p-3 font-mono text-sm text-default">
          {codes.map((c) => (
            <li key={c} className="text-center">{c}</li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <CopyButton text={codes.join("\n")} label={t("codes.copy")} />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={<Download aria-hidden className="size-4" />}
            onClick={() => {
              const url = URL.createObjectURL(new Blob([recoveryCodesFile(codes, account, new Date())], { type: "text/plain" }));
              const a = document.createElement("a");
              a.href = url;
              a.download = "realtron-recovery-codes.txt";
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            {t("codes.download")}
          </Button>
        </div>
        <Checkbox label={t("codes.saved")} checked={saved} onChange={(e) => setSaved(e.target.checked)} />
        <Button
          disabled={!saved}
          loading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onDone();
            } finally {
              setBusy(false);
            }
          }}
        >
          {doneLabel}
        </Button>
      </div>
    </Card>
  );
}
