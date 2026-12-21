"use client";

/**
 * React bindings for capabilities (FRONTEND_ARCHITECTURE §5.2).
 *
 *   <CapabilityProvider session={session} orgId={orgId}>…</CapabilityProvider>
 *   const canAssign = useCan("leads.assign");
 *   <Can cap="pipeline.configure" fallback={<ReadOnlyNote />}>…</Can>
 *
 * The provider is mounted by workspace layouts. Outside a provider nothing is
 * granted, so a missing provider fails closed.
 */
import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Session, WorkspaceOrgId } from "@/lib/session/types";
import { capabilitiesFor } from "./capabilities";
import type { Capability } from "./matrix";

const EMPTY: ReadonlySet<Capability> = new Set();
const CapabilityContext = createContext<ReadonlySet<Capability>>(EMPTY);

export function CapabilityProvider({
  session,
  orgId = null,
  children,
}: {
  session: Session | null | undefined;
  orgId?: WorkspaceOrgId | null;
  children: ReactNode;
}) {
  const caps = useMemo(() => (session ? capabilitiesFor(session, { orgId }) : EMPTY), [session, orgId]);
  return <CapabilityContext.Provider value={caps}>{children}</CapabilityContext.Provider>;
}

export function useCapabilities(): ReadonlySet<Capability> {
  return useContext(CapabilityContext);
}

/** True when every listed capability is granted. */
export function useCan(...required: Capability[]): boolean {
  const caps = useCapabilities();
  return required.every((c) => caps.has(c));
}

export function Can({
  cap,
  anyOf,
  fallback = null,
  children,
}: {
  /** All of these are required. */
  cap?: Capability | Capability[];
  /** At least one of these is required. */
  anyOf?: Capability[];
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const caps = useCapabilities();
  const all = cap ? (Array.isArray(cap) ? cap : [cap]) : [];
  const allowed = all.every((c) => caps.has(c)) && (!anyOf || anyOf.some((c) => caps.has(c)));
  return <>{allowed ? children : fallback}</>;
}
