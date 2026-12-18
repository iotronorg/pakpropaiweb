"use client";

import { DirectionProvider } from "@radix-ui/react-direction";
import { QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { useEffect, useState } from "react";
import { isRTL } from "@/i18n/config";
import { ConnectionNote } from "@/components/ConnectionNote";
import { SessionExpiredDialog } from "@/components/SessionExpiredDialog";
import { api } from "@/lib/api";
import { readCookie } from "@/lib/api/interceptors";
import { createQueryClient } from "@/lib/query-client";
import { listenToOtherTabs } from "@/lib/session/cross-tab";
import { clearLocalSession } from "@/lib/session/use-session";
import { config as zodConfig } from "zod/v4/core";

// KI-FE-133: Zod's one-time `new Function` probe is refused by the script policy (no 'unsafe-eval') and the
// browser reports a CSP violation for it although Zod catches it. Without eval Zod already runs jitless.
zodConfig({ jitless: true });

export function Providers({
  children,
  locale,
  messages,
}: {
  children: React.ReactNode;
  locale: string;
  messages: Record<string, unknown>;
}) {
  const [queryClient] = useState(createQueryClient);

  useEffect(() => {
    // FE-AUTH-006: older versions saved the whole user here (phone, email, national ID). Remove what is left.
    try {
      localStorage.removeItem("realtron-auth");
      localStorage.removeItem("pakprop-auth");
    } catch { /* storage blocked: nothing saved either */ }
    // The cookie lasts a year: ask only when it's missing. `auth/csrf/` is unauthenticated, so every call counts
    // against the backend's per-network anonymous limit (KI-FE-135); a write refused for CSRF fetches it again.
    if (!readCookie("csrftoken")) api.get("/auth/csrf/").catch(() => {});
  }, []);

  // QA-FE-004: sign-out and sign-in in another tab reach this one.
  useEffect(() => listenToOtherTabs(() => clearLocalSession(queryClient)), [queryClient]);

  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      {/* Radix primitives (Tabs, Select, menus, radio groups) default to LTR; follow the page (KI-FE-042). */}
      <DirectionProvider dir={isRTL(locale) ? "rtl" : "ltr"}>
        <QueryClientProvider client={queryClient}>
          {children}
          <ConnectionNote />
          <SessionExpiredDialog />
        </QueryClientProvider>
      </DirectionProvider>
    </NextIntlClientProvider>
  );
}
