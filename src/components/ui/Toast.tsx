"use client";

/**
 * Toast — FRONTEND_DESIGN_SYSTEM §6, §8.
 * success/info auto-dismiss after 5 s; errors persist until closed; optional
 * action (e.g. Undo); bottom-end (bottom-start in RTL); max 3 visible;
 * polite live region (errors assertive).
 *
 *   <ToastProvider>…app…</ToastProvider>
 *   const toast = useToast();
 *   toast({ title: "Listing archived", action: { label: "Undo", onClick: restore } });
 *   toast({ tone: "error", title: "Couldn't save", description: errorMessage(e) });
 */
import * as RT from "@radix-ui/react-toast";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useDirection } from "@radix-ui/react-direction";
import { useTranslations } from "next-intl";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type ToastTone = "success" | "error" | "info";

export type ToastInput = {
  title: string;
  description?: string;
  tone?: ToastTone;
  action?: { label: string; onClick: () => void };
};

type ToastItem = ToastInput & { id: number; open: boolean };

const MAX_VISIBLE = 3;
const ToastContext = createContext<((t: ToastInput) => void) | null>(null);

const icons: Record<ToastTone, typeof Info> = { success: CheckCircle2, error: AlertCircle, info: Info };
const iconTone: Record<ToastTone, string> = { success: "text-[var(--green-300)]", error: "text-[var(--red-300)]", info: "text-[var(--sky-300)]" };

let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const tu = useTranslations("ui");
  // Toasts sit at the inline end: swipe them away towards it (right in English, left in Urdu/Arabic).
  const dir = useDirection();
  const [items, setItems] = useState<ToastItem[]>([]);

  const push = useCallback((t: ToastInput) => {
    const item: ToastItem = { tone: "success", ...t, id: nextId++, open: true };
    setItems((prev) => [...prev, item].slice(-MAX_VISIBLE));
  }, []);

  const close = (id: number) => setItems((prev) => prev.filter((t) => t.id !== id));

  return (
    <ToastContext.Provider value={push}>
      <RT.Provider swipeDirection={dir === "rtl" ? "left" : "right"} duration={5000} label={tu("notifications")}>
        {children}
        {items.map((t) => {
          const tone = t.tone ?? "success";
          const Icon = icons[tone];
          return (
            <RT.Root
              key={t.id}
              type={tone === "error" ? "foreground" : "background"}
              duration={tone === "error" ? Infinity : 5000}
              onOpenChange={(open) => !open && close(t.id)}
              className="flex w-full items-start gap-3 rounded-card bg-inverse p-3 text-sm text-inverse shadow-e2 data-[state=open]:animate-ds-fade-in"
            >
              <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", iconTone[tone])} />
              <div className="min-w-0 flex-1">
                <RT.Title className="font-medium">{t.title}</RT.Title>
                {t.description && <RT.Description className="mt-0.5 text-[var(--slate-200)]">{t.description}</RT.Description>}
              </div>
              {t.action && (
                <RT.Action altText={t.action.label} asChild>
                  <button
                    type="button"
                    onClick={t.action.onClick}
                    className="shrink-0 rounded-control px-2 py-0.5 font-medium text-[var(--cobalt-200)] hover:bg-[var(--slate-800)] focus-visible:outline-2 focus-visible:outline-focus"
                  >
                    {t.action.label}
                  </button>
                </RT.Action>
              )}
              <RT.Close aria-label={tu("dismiss")} className="-m-0.5 shrink-0 rounded-control p-1 text-[var(--slate-300)] hover:text-inverse focus-visible:outline-2 focus-visible:outline-focus">
                <X aria-hidden className="size-4" />
              </RT.Close>
            </RT.Root>
          );
        })}
        <RT.Viewport className="fixed bottom-0 end-0 z-[60] flex w-full max-w-[400px] flex-col gap-2 p-4 outline-none" />
      </RT.Provider>
    </ToastContext.Provider>
  );
}

export function useToast(): (t: ToastInput) => void {
  const push = useContext(ToastContext);
  return useMemo(
    () =>
      push ??
      (() => {
        if (process.env.NODE_ENV !== "production") console.warn("useToast called outside <ToastProvider>");
      }),
    [push],
  );
}
