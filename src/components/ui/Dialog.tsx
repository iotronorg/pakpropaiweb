"use client";

/**
 * Dialog — FRONTEND_DESIGN_SYSTEM §6, §8. Radix Dialog: focus trap, Esc closes,
 * focus returns to the trigger. Sizes sm 400 / md 560 / lg 720; below `md`
 * (768 px) the dialog becomes a bottom sheet (max 90 vh).
 *
 * `ConfirmDialog` is the standard confirmation for destructive or external
 * effects: it names the object and the consequence, and keeps the dialog open
 * with an inline error if the action fails.
 */
import * as RD from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { cn } from "@/lib/utils";
import { Button } from "./Button";

export const Dialog = RD.Root;
export const DialogTrigger = RD.Trigger;
export const DialogClose = RD.Close;

/**
 * Rendered inside `RD.Content` (mounted only while open), so it sees what had focus before the dialog
 * took it. Radix returns focus to that element when a dialog closes; when the screen instead removes the
 * whole dialog (`{open && <XDialog/>}`), focus fell to <body> — this puts it back (FE-QA-003, WCAG 2.4.3).
 */
export function ReturnFocus() {
  const [opener] = useState(() => (typeof document !== "undefined" && document.activeElement instanceof HTMLElement ? document.activeElement : null));
  useEffect(
    () => () => {
      setTimeout(() => {
        const now = document.activeElement;
        if (opener?.isConnected && (!now || now === document.body)) opener.focus();
      }, 0);
    },
    [opener],
  );
  return null;
}

const widths = { sm: "md:max-w-[400px]", md: "md:max-w-[560px]", lg: "md:max-w-[720px]" } as const;

export function DialogContent({
  title,
  description,
  size = "md",
  children,
  footer,
  hideClose = false,
  className,
}: {
  title: string;
  description?: ReactNode;
  size?: keyof typeof widths;
  children?: ReactNode;
  footer?: ReactNode;
  hideClose?: boolean;
  className?: string;
}) {
  const tu = useTranslations("ui");
  return (
    <RD.Portal>
      <RD.Overlay className="fixed inset-0 z-50 bg-[rgba(18,22,27,0.45)] data-[state=open]:animate-ds-fade-in" />
      <RD.Content
        className={cn(
          "fixed z-50 flex flex-col bg-surface text-default shadow-e2 focus:outline-none",
          // mobile: bottom sheet
          "inset-x-0 bottom-0 max-h-[90vh] rounded-t-dialog data-[state=open]:animate-ds-slide-in-bottom",
          // md+: centred dialog
          "md:inset-x-auto md:bottom-auto md:start-1/2 md:top-1/2 md:w-[calc(100%-2rem)] md:-translate-y-1/2 md:ltr:-translate-x-1/2 md:rtl:translate-x-1/2 md:rounded-dialog md:data-[state=open]:animate-ds-scale-in",
          widths[size],
          className,
        )}
      >
        <ReturnFocus />
        <div className="flex items-start gap-4 px-6 pt-5 pb-3">
          <div className="min-w-0 flex-1">
            <RD.Title className="text-base font-semibold leading-6">{title}</RD.Title>
            {description ? (
              <RD.Description className="mt-1 text-sm text-muted">{description}</RD.Description>
            ) : (
              <RD.Description className="sr-only">{title}</RD.Description>
            )}
          </div>
          {!hideClose && (
            <RD.Close
              aria-label={tu("close")}
              className="-me-2 -mt-1 inline-flex size-8 items-center justify-center rounded-control text-muted hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <X aria-hidden className="size-4" />
            </RD.Close>
          )}
        </div>
        {children && <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4 text-sm">{children}</div>}
        {footer && (
          <div className="flex flex-col-reverse gap-2 border-t border-default px-6 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end md:pb-4">
            {footer}
          </div>
        )}
      </RD.Content>
    </RD.Portal>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = false,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Name the object and the consequence. */
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  /** Resolve to close; reject to show the error and stay open. */
  onConfirm: () => Promise<unknown> | unknown;
  /** Extra content, e.g. a reason field or typed-name confirmation. */
  children?: ReactNode;
}) {
  const tu = useTranslations("ui");
  const errorMessage = useErrorMessage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        if (!next) setError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent
        size="sm"
        title={title}
        description={description}
        footer={
          <>
            <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>
              {cancelLabel ?? tu("cancel")}
            </Button>
            <Button variant={destructive ? "danger" : "primary"} onClick={confirm} loading={busy}>
              {confirmLabel}
            </Button>
          </>
        }
      >
        {children}
        {error && (
          <p role="alert" className="mt-2 text-sm text-danger-fg">
            {error}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
