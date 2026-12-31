"use client";

/** Shared pieces of the public auth pages (FE-AUTH-005): page shell, password field, WhatsApp code form. */
import { BrandLogo } from "@/components/BrandLogo";
import { isAxiosError } from "axios";
import { Eye, EyeOff, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode, type Ref } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Alert, Card } from "@/components/ui/Surface";
import { locales, type Locale } from "@/i18n/config";
import { setLocale } from "@/i18n/setLocale";
import type { CodeChannel } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { SUPPORT_WHATSAPP } from "@/lib/support";
import { cn } from "@/lib/utils";

export const linkClass =
  "rounded-control font-medium text-brand-fg hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

const LANGUAGE_NAMES: Record<Locale, string> = { en: "English", ur: "اردو", ar: "العربية" };

/** The site language (cookie + reload), for pages outside a workspace. */
export function LanguagePicker() {
  const t = useTranslations("auth");
  const locale = useLocale();
  return (
    <select
      aria-label={t("language")}
      value={locale}
      onChange={(e) => setLocale(e.target.value as Locale)}
      className="h-9 rounded-control border border-default bg-surface px-2 text-sm text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      {locales.map((l) => (
        <option key={l} value={l} lang={l}>
          {LANGUAGE_NAMES[l]}
        </option>
      ))}
    </select>
  );
}

export function AuthShell({ title, subtitle, wide = false, languagePicker = true, children, footer }: {
  title: string;
  subtitle?: ReactNode;
  wide?: boolean;
  /** Off for the second sign-in step: changing the language reloads the page, which drops its challenge. */
  languagePicker?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main id="main-content" className="min-h-dvh bg-canvas px-4 py-8">
      <div className={cn("mx-auto w-full space-y-6", wide ? "max-w-2xl" : "max-w-sm")}>
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className={cn(linkClass, "flex shrink-0 items-center")}>
            <BrandLogo label="RealTron AI" className="h-9 w-auto" />
          </Link>
          {languagePicker && <LanguagePicker />}
        </div>
        <div>
          <h1 className="text-2xl font-semibold text-default">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        </div>
        {children}
        {footer && <div className="space-y-2 text-center text-sm text-muted">{footer}</div>}
      </div>
    </main>
  );
}

export function AuthCard({ children, onSubmit }: { children: ReactNode; onSubmit?: () => void }) {
  return (
    <Card>
      {onSubmit ? (
        <form
          noValidate
          className="space-y-4 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          {children}
        </form>
      ) : (
        <div className="space-y-4 p-5">{children}</div>
      )}
    </Card>
  );
}

/** Always in the page, so screen readers announce an error that appears in it. */
export function FormError({ children }: { children: string | null }) {
  return <div aria-live="polite">{children && <Alert tone="danger" title={children} />}</div>;
}

/** Support's WhatsApp, when the platform number is set. */
export function SupportLink({ children }: { children: ReactNode }) {
  if (!SUPPORT_WHATSAPP) return null;
  return (
    <a href={`https://wa.me/${SUPPORT_WHATSAPP}`} target="_blank" rel="noopener noreferrer" className={buttonClasses("secondary", "md", "w-full")}>
      <MessageCircle aria-hidden className="size-4" />
      {children}
    </a>
  );
}

/** "By creating an account you agree to…" with both legal pages linked (new tab: the form keeps its values). */
export function TermsNote() {
  const t = useTranslations("auth");
  const to = (href: string) =>
    function LegalLink(chunks: ReactNode) {
      return (
        <Link href={href} target="_blank" className={cn(linkClass, "underline")}>
          {chunks}
        </Link>
      );
    };
  return <p className="text-[13px] text-muted">{t.rich("terms", { terms: to("/terms"), privacy: to("/privacy-policy") })}</p>;
}

// ── Passwords ────────────────────────────────────────────────────────────

/** What the backend's validators refuse that the browser can tell (it also refuses common passwords). */
export function passwordIssue(pw: string): "short" | "numeric" | null {
  if (pw.length < 8) return "short";
  return /^\d+$/.test(pw) ? "numeric" : null;
}

export function passwordStrength(pw: string): 1 | 2 | 3 {
  if (passwordIssue(pw)) return 1;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z0-9]/].filter((r) => r.test(pw)).length;
  return kinds >= 3 || (kinds === 2 && pw.length >= 12) ? 3 : kinds === 2 ? 2 : 1;
}

const STRENGTH_KEYS = { 1: "weak", 2: "fair", 3: "strong" } as const;
const STRENGTH_BAR = { 1: "w-1/3 bg-danger-solid", 2: "w-2/3 bg-warning-solid", 3: "w-full bg-success-solid" } as const;

export function PasswordField({ label, value, onChange, error, meter = false, size = "lg", autoComplete, required = true, name }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  /** New passwords: shows the rules and how strong it is. */
  meter?: boolean;
  size?: "md" | "lg";
  autoComplete: "current-password" | "new-password";
  required?: boolean;
  name?: string;
}) {
  const t = useTranslations("auth.password");
  const [show, setShow] = useState(false);
  const strength = passwordStrength(value);
  return (
    <div>
      <Field label={label} name={name} error={error} helper={meter ? t("rules") : undefined} required={required}>
        <Input
          size={size}
          type={show ? "text" : "password"}
          dir="ltr"
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          endAdornment={
            <button
              type="button"
              aria-label={show ? t("hide") : t("show")}
              onClick={() => setShow((v) => !v)}
              className="-me-2 rounded-control p-2 hover:text-default focus-visible:outline-2 focus-visible:outline-focus"
            >
              {show ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
            </button>
          }
        />
      </Field>
      {meter && value && (
        <div className="mt-2">
          <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className={cn("h-full rounded-full transition-[width] duration-150", STRENGTH_BAR[strength])} />
          </div>
          <p className="mt-1 text-[13px] text-muted">{t("strength", { level: t(STRENGTH_KEYS[strength]) })}</p>
        </div>
      )}
    </div>
  );
}

// ── Errors ───────────────────────────────────────────────────────────────

/**
 * Field messages of a 400, every message per field. Some auth views answer plain `serializer.errors`, which
 * the error envelope doesn't repeat as `fields`, so the body is read too.
 */
function serverFieldLists(error: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const api = toApiError(error);
  for (const [k, v] of Object.entries(api.fields)) if (v.length) out[k] = v;
  const body: unknown = isAxiosError(error) && error.response?.status === 400 ? error.response.data : null;
  if (body && typeof body === "object") {
    for (const [k, v] of Object.entries(body)) if (!out[k] && Array.isArray(v) && v.length && v.every((x) => typeof x === "string")) out[k] = v;
  }
  return out;
}

/** The backend's password reasons (Django validators: agent and organization sign-up, reset, change — FBG-087). */
const PASSWORD_REASONS: readonly [RegExp, "short" | "numeric" | "common" | "similar"][] = [
  [/too short/i, "short"],
  [/entirely numeric/i, "numeric"],
  [/too common/i, "common"],
  [/too similar/i, "similar"],
];

/** Backend password reasons in the page language; a reason we don't know is shown as the backend wrote it. */
export function usePasswordReasons() {
  const t = useTranslations("auth.password");
  return (messages: readonly string[]): string =>
    [
      ...new Set(
        messages.map((m) => {
          const hit = PASSWORD_REASONS.find(([re]) => re.test(m));
          return hit ? t(hit[1]) : m;
        }),
      ),
    ].join(" ");
}

/** Field messages of a 400, one text per field; password fields (`password`, `new_password`) in the page language. */
export function useServerFields() {
  const reasons = usePasswordReasons();
  return (error: unknown): Record<string, string> =>
    Object.fromEntries(
      Object.entries(serverFieldLists(error)).map(([k, v]) => [k, k === "password" || k === "new_password" ? reasons(v) : v.join(" ")]),
    );
}

/** "in 40 seconds" under a minute, else whole minutes rounded up. */
function waitParts(seconds: number) {
  return seconds < 60 ? { unit: "seconds" as const, seconds: Math.max(1, Math.ceil(seconds)) } : { unit: "minutes" as const, minutes: Math.ceil(seconds / 60) };
}

/** Messages for failures that don't depend on the form: too many tries, offline, server error. Else null. */
export function useCommonError() {
  const t = useTranslations("auth.errors");
  return (error: unknown): string | null => {
    const e = toApiError(error);
    if (e.kind === "throttled") {
      // The real wait from the 429 (FBG-088); the shared OTP limit without one is "up to an hour".
      if (!e.retryAfterSeconds) return t("throttled");
      const w = waitParts(e.retryAfterSeconds);
      return w.unit === "seconds" ? t("throttledForSeconds", { seconds: w.seconds }) : t("throttledFor", { minutes: w.minutes });
    }
    if (e.kind === "network") return t("network");
    if (e.kind === "server") return t("server");
    return null;
  };
}

// ── WhatsApp code ────────────────────────────────────────────────────────

export const RESEND_SECONDS = 60;

/** Arabic and Persian keyboards type other digits. */
function latinDigits(v: string) {
  return v.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));
}

export function cleanCode(v: string) {
  return latinDigits(v).replace(/\D/g, "").slice(0, 6);
}

export function CodeField({ value, onChange, error, autoFocus = true }: { value: string; onChange: (v: string) => void; error?: string; autoFocus?: boolean }) {
  const t = useTranslations("auth.code");
  return (
    <Field label={t("label")} helper={t("help")} error={error} required>
      <Input
        size="lg"
        dir="ltr"
        autoFocus={autoFocus}
        inputMode="numeric"
        autoComplete="one-time-code"
        inputClassName="text-center font-mono text-lg tracking-[0.4em]"
        placeholder="000000"
        value={value}
        onChange={(e) => onChange(cleanCode(e.target.value))}
      />
    </Field>
  );
}

/**
 * A 6-digit code from an authenticator app. No `maxLength`: apps copy codes as "123 456", which the browser
 * would cut to five digits before we could drop the space (UX-J12).
 */
export function AppCodeField({ label, helper, value, onChange, autoFocus = false, inputRef, className }: {
  label: string;
  helper?: string;
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  className?: string;
}) {
  return (
    <Field label={label} helper={helper}>
      <Input
        ref={inputRef}
        size="lg"
        dir="ltr"
        autoFocus={autoFocus}
        inputMode="numeric"
        autoComplete="one-time-code"
        className={className}
        inputClassName="text-center font-mono text-lg tracking-[0.4em]"
        placeholder="000000"
        value={value}
        onChange={(e) => onChange(cleanCode(e.target.value))}
      />
    </Field>
  );
}

/** A field that takes an authenticator or a recovery code: only the digits of other keyboards are changed. */
export function cleanAnyCode(v: string) {
  return latinDigits(v).slice(0, 20);
}

/**
 * "Send a new code", off for a minute after each send, or for the server's wait after a 429 (FBG-088).
 * `onResend` throws when sending failed.
 */
/** Why a code couldn't be sent, in the page language. */
export function useSendError() {
  const t = useTranslations("auth");
  const common = useCommonError();
  return (e: unknown): string => (toApiError(e).code === "auth.email_unavailable" ? t("emailCode.unavailable") : (common(e) ?? t("code.sendFailed")));
}

/** Where to look for an emailed code. It never says whether the account has a verified address. */
export function EmailCodeNotice({ phone }: { phone: string }) {
  const t = useTranslations("auth.emailCode");
  return (
    <Alert tone="info" title={t("sentTitle")}>
      {t.rich("sentTo", { phone: () => <bdi dir="ltr">{phone}</bdi> })}
    </Alert>
  );
}

/** The backup when WhatsApp doesn't arrive: ask for a new code on the other channel. */
export function SwitchChannelButton({ channel, onSwitch }: { channel: CodeChannel; onSwitch: (to: CodeChannel) => Promise<void> }) {
  const t = useTranslations("auth.emailCode");
  const [busy, setBusy] = useState(false);
  return (
    <Button
      type="button"
      variant="link"
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await onSwitch(channel === "email" ? "whatsapp" : "email");
        } finally {
          setBusy(false);
        }
      }}
    >
      {t(channel === "email" ? "whatsappInstead" : "instead")}
    </Button>
  );
}

export function ResendButton({ onResend, onError }: { onResend: () => Promise<unknown>; onError: (e: unknown) => void }) {
  const t = useTranslations("auth.code");
  const [left, setLeft] = useState(RESEND_SECONDS);
  const [busy, setBusy] = useState(false);
  const [resent, setResent] = useState(false);
  const waiting = left > 0;
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [waiting]);
  return (
    <div>
      <Button
        type="button"
        variant="link"
        loading={busy}
        disabled={waiting}
        onClick={async () => {
          setBusy(true);
          setResent(false);
          try {
            await onResend();
            setResent(true);
            setLeft(RESEND_SECONDS);
          } catch (e) {
            const wait = toApiError(e);
            if (wait.kind === "throttled" && wait.retryAfterSeconds) setLeft(wait.retryAfterSeconds);
            onError(e);
          } finally {
            setBusy(false);
          }
        }}
      >
        {!waiting ? t("resend") : left < 60 ? t("resendIn", { seconds: left }) : t("resendInMinutes", { minutes: Math.ceil(left / 60) })}
      </Button>
      <p aria-live="polite" className="text-[13px] text-muted">
        {resent ? t("resent") : ""}
      </p>
    </div>
  );
}
