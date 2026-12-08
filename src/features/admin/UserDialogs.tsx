"use client";

/**
 * FE-ADMIN-002 dialogs: an action with a reason (deactivate, reset MFA), create an account (SCR-ADM-004),
 * edit name and email, and change a platform role (SCR-ADM-005). Refusals the backend names
 * (`users.*` codes) are said in the page language; anything else falls back to the shared messages.
 */
import { useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Alert } from "@/components/ui/Surface";
import { ownMessage, toApiError } from "@/lib/api/errors";
import { useCan } from "@/lib/permissions/react";
import type { AccountType, PlatformRole } from "@/lib/session/types";
import { ACCOUNT_TYPES, MAX_REASON, PLATFORM_ROLES, toE164, type UserList } from "./users-api";

const KNOWN = [
  "reason_required",
  "cannot_deactivate_self",
  "mfa_not_enabled",
  "cannot_change_own_role",
  "platform_role_admin_only",
  "admin_role_super_only",
  "not_found",
] as const;

/** A refusal in words: a known `users.*` code, else the backend's own text, else the shared message. */
export function useUserError() {
  const t = useTranslations("admin.userErrors");
  const tu = useTranslations("ui");
  return (error: unknown): string => {
    const e = toApiError(error);
    const code = e.code?.replace(/^users\./, "");
    if (code && (KNOWN as readonly string[]).includes(code)) return t(code as (typeof KNOWN)[number]);
    if (e.fields.phone) return t("phoneTaken");
    return ownMessage(error) ?? tu(`error.message.${e.kind}`);
  };
}

function useSubmit<T>(run: () => Promise<T>, done: (r: T) => void) {
  const message = useUserError();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e?: FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      done(await run());
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, setError, submit };
}

function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  busy,
  error,
  submitLabel,
  destructive,
  onSubmit,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  busy: boolean;
  error: string | null;
  submitLabel: string;
  destructive?: boolean;
  onSubmit: (e: FormEvent) => void;
  children: ReactNode;
}) {
  const t = useTranslations("admin.dialog");
  const formId = `form-${title.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent
        size="sm"
        title={title}
        description={description}
        footer={
          <>
            <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>
              {t("cancel")}
            </Button>
            <Button type="submit" form={formId} variant={destructive ? "danger" : "primary"} loading={busy}>
              {submitLabel}
            </Button>
          </>
        }
      >
        <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
          {children}
          {error && <Alert tone="danger" title={error} />}
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** An action with a required reason (≤ 500): deactivate, reset MFA (audit log), reject an agent (sent to them). */
export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  destructive = false,
  reasonHelp,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  submitLabel: string;
  destructive?: boolean;
  /** Where the reason goes (default: the audit log). */
  reasonHelp?: string;
  onConfirm: (reason: string) => Promise<unknown>;
}) {
  const t = useTranslations("admin.dialog");
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState(false);
  const form = useSubmit(
    () => onConfirm(reason.trim()),
    () => close(false),
  );
  function close(next: boolean) {
    if (!next) {
      setReason("");
      setMissing(false);
      form.setError(null);
    }
    onOpenChange(next);
  }
  return (
    <FormDialog
      open={open}
      onOpenChange={close}
      title={title}
      description={description}
      busy={form.busy}
      error={form.error}
      submitLabel={submitLabel}
      destructive={destructive}
      onSubmit={(e) => {
        e.preventDefault();
        if (!reason.trim()) return setMissing(true);
        void form.submit();
      }}
    >
      <Field label={t("reason")} helper={reasonHelp ?? t("reasonHelp")} error={missing ? t("reasonRequired") : undefined} required>
        <Textarea value={reason} maxLength={MAX_REASON} rows={3} onChange={(e) => (setReason(e.target.value), setMissing(false))} />
      </Field>
    </FormDialog>
  );
}

export function CreateUserDialog({
  open,
  onOpenChange,
  create,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  create: (v: { phone: string; name: string; email: string; role: AccountType }) => Promise<UserList>;
  onCreated: (user: UserList) => void;
}) {
  const t = useTranslations("admin.create");
  const tt = useTranslations("admin.accountType");
  // Only a super admin creates admin accounts (FBG-107); the others aren't offered the type.
  const canAdmins = useCan("admin.platform_roles");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AccountType>("client");
  const [phoneError, setPhoneError] = useState(false);
  const e164 = toE164(phone);
  const form = useSubmit(
    () => create({ phone: e164 ?? phone, name: name.trim(), email: email.trim(), role }),
    (user) => {
      onOpenChange(false);
      onCreated(user);
    },
  );
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("title")}
      description={t("description")}
      busy={form.busy}
      error={form.error}
      submitLabel={t("submit")}
      onSubmit={(e) => {
        e.preventDefault();
        if (!e164) return setPhoneError(true);
        void form.submit();
      }}
    >
      <Field label={t("phone")} helper={t("phoneHelp")} error={phoneError ? t("phoneInvalid") : undefined} required>
        <Input type="tel" dir="ltr" autoComplete="off" value={phone} onChange={(e) => (setPhone(e.target.value), setPhoneError(false))} />
      </Field>
      <Field label={t("name")}>
        <Input value={name} maxLength={200} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label={t("email")}>
        <Input type="email" dir="ltr" value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label={t("type")} helper={t(`typeHelp.${role}`)}>
        <Select value={role} onValueChange={(v) => setRole(v as AccountType)} options={ACCOUNT_TYPES.filter((a) => a !== "admin" || canAdmins).map((a) => ({ value: a, label: tt(a) }))} />
      </Field>
    </FormDialog>
  );
}

export function EditUserDialog({
  open,
  onOpenChange,
  initial,
  save,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: { name: string; email: string };
  save: (v: { name: string; email: string }) => Promise<unknown>;
}) {
  const t = useTranslations("admin.edit");
  const [name, setName] = useState(initial.name);
  const [email, setEmail] = useState(initial.email);
  const form = useSubmit(
    () => save({ name: name.trim(), email: email.trim() }),
    () => onOpenChange(false),
  );
  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title={t("title")} busy={form.busy} error={form.error} submitLabel={t("submit")} onSubmit={(e) => void form.submit(e)}>
      <Field label={t("name")}>
        <Input value={name} maxLength={200} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label={t("email")}>
        <Input type="email" dir="ltr" value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} />
      </Field>
    </FormDialog>
  );
}

const NONE = "none";

export function PlatformRoleDialog({
  open,
  onOpenChange,
  who,
  current,
  save,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  who: string;
  current: PlatformRole | null;
  save: (v: { role: PlatformRole | null; reason: string }) => Promise<unknown>;
}) {
  const t = useTranslations("admin.platformRole");
  const tr = useTranslations("admin.role");
  const [role, setRole] = useState<string>(current ?? NONE);
  const [reason, setReason] = useState("");
  const next = role === NONE ? null : (role as PlatformRole);
  const form = useSubmit(
    () => save({ role: next, reason: reason.trim() }),
    () => onOpenChange(false),
  );
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("title", { who })}
      description={t("description")}
      busy={form.busy}
      error={form.error}
      submitLabel={t("submit")}
      destructive={next === null && current !== null}
      onSubmit={(e) => {
        e.preventDefault();
        if (next === current) return onOpenChange(false);
        void form.submit();
      }}
    >
      <Field label={t("role")} helper={t(`help.${next ?? "none"}`)}>
        <Select
          value={role}
          onValueChange={setRole}
          options={[...PLATFORM_ROLES.map((r) => ({ value: r, label: tr(r) })), { value: NONE, label: t("none") }]}
        />
      </Field>
      {current !== null && next !== current && <Alert tone="warning" title={t("signedOut")} />}
      <Field label={t("reason")} helper={t("reasonHelp")}>
        <Textarea value={reason} maxLength={MAX_REASON} rows={2} onChange={(e) => setReason(e.target.value)} />
      </Field>
    </FormDialog>
  );
}
