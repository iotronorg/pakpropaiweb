/**
 * Render with the app's providers: TanStack Query (no retries), next-intl (en),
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
import messages from "@/messages/en.json";

export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
}

export type ProviderOptions = {
  session?: Session | null;
  orgId?: WorkspaceOrgId | null;
  queryClient?: QueryClient;
};

export function TestProviders({ session = null, orgId = null, queryClient, children }: ProviderOptions & { children: ReactNode }) {
  const client = queryClient ?? createTestQueryClient();
  return (
    <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
      <QueryClientProvider client={client}>
        <CapabilityProvider session={session} orgId={orgId}>
          {children}
        </CapabilityProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>
  );
}

export function renderWithProviders(ui: ReactElement, opts: ProviderOptions & Omit<RenderOptions, "wrapper"> = {}) {
  const { session, orgId, queryClient = createTestQueryClient(), ...rest } = opts;
  return {
    queryClient,
    ...render(ui, {
      wrapper: ({ children }) => (
        <TestProviders session={session} orgId={orgId} queryClient={queryClient}>
          {children}
        </TestProviders>
      ),
      ...rest,
    }),
  };
}
