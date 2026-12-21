/**
 * Render with the app's providers: TanStack Query (no retries), next-intl (en, or `locale`),
 * and capabilities for a session/org.
 *
 *   const { queryClient } = renderWithProviders(<LeadsPage />, { session: makeSession({ role: "owner" }), orgId: TEST_ORG_ID });
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderOptions } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { CapabilityProvider } from "@/lib/permissions/react";
import type { Session, WorkspaceOrgId } from "@/lib/session/types";
import { SESSION_QUERY_KEY } from "@/lib/session/use-session";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import ur from "@/messages/ur.json";

const MESSAGES = { en, ar, ur };

/** A missing or malformed message is a bug (a removed key still in use, a typo): fail the test. */
function failOnIntlError(error: Error): void {
  throw error;
}

export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
}

export type ProviderOptions = {
  session?: Session | null;
  orgId?: WorkspaceOrgId | null;
  queryClient?: QueryClient;
  locale?: keyof typeof MESSAGES;
};

export function TestProviders({ session = null, orgId = null, queryClient, locale = "en", children }: ProviderOptions & { children: ReactNode }) {
  const client = queryClient ?? createTestQueryClient();
  return (
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone="UTC" onError={failOnIntlError}>
      <QueryClientProvider client={client}>
        <CapabilityProvider session={session} orgId={orgId}>
          {children}
        </CapabilityProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>
  );
}

export function renderWithProviders(ui: ReactElement, opts: ProviderOptions & Omit<RenderOptions, "wrapper"> = {}) {
  const { session, orgId, queryClient = createTestQueryClient(), locale, ...rest } = opts;
  // The workspace layout has the session cached before a page renders; do the same.
  if (session && queryClient.getQueryData(SESSION_QUERY_KEY) === undefined) queryClient.setQueryData(SESSION_QUERY_KEY, session);
  return {
    queryClient,
    ...render(ui, {
      wrapper: ({ children }) => (
        <TestProviders session={session} orgId={orgId} queryClient={queryClient} locale={locale}>
          {children}
        </TestProviders>
      ),
      ...rest,
    }),
  };
}
