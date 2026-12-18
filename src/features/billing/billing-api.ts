"use client";

/**
 * FE-BILL-001…003 billing in the workspace (SCR-ORG-110…112) against pakpropai apps/billing/views.py
 * (backend session 57, FBG-170). All four calls act for the active organization (X-Organization-ID) and
 * need owner or org admin (`billing.manage`); anyone else gets 403 `billing.forbidden`.
 *
 *   GET  billing/plans/      public catalogue {results: [{code, name, limits, prices: [{currency, amount|null,
 *                            interval, stripe}], upgradeable, contact_sales}], current_plan}. `amount: null` =
 *                            price to be announced: never invent one.
 *   GET  billing/usage/      {plan, limits, usage: {agents, inventory, wa_tokens: {used, limit|null, remaining}}}
 *   POST billing/checkout/   {plan} (Idempotency-Key) → {checkout_url} (Stripe: AE/GB/US/CA) or, for invoice
 *                            markets (PK), {checkout_url: null, manual: true, plan, amount|null, currency}.
 *                            Stripe returns to /w/{org}/billing/success?plan= (cancel: /w/{org}/billing).
 *                            400 billing.invalid_plan | billing.not_configured | billing.origin_not_allowed;
 *                            502 billing.provider_error.
 *   POST billing/portal/     {url} of a Stripe customer portal returning to /w/{org}/billing;
 *                            400 billing.no_subscription; 502 billing.provider_error.
 *   UX-J11 (owner 2026-12-17): `billing/usage/` also says {gateway: stripe|manual|safepay|bsecure,
 *                            has_subscription, invoice_request: {id, plan, status, requested_at,
 *                            requested_by_name}|null}; the manual checkout answer carries `request` (the open
 *                            request, kept until staff record the payment) and the catalogue `amount` only.
 *   DELETE billing/invoice-request/  withdraws it → 204; 404 billing.no_request.
 *   Inviting/accepting/changing someone to agent with no free seat: 402 billing.agent_seats_full.
 *   GET  billing/invoices/   {invoices: [...]} newest first: manual (PK) payments and up to 20 Stripe invoices;
 *                            amounts in minor units; not paged (at most 70 rows).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { api, newIdempotencyKey } from "@/lib/api";
import type { BillingInvoice } from "@/lib/api/generated/model";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";

export type { BillingInvoice };

export const PLAN_CODES = ["trial", "basic", "professional", "enterprise"] as const;
export type PlanCode = (typeof PLAN_CODES)[number];
export const METERS = ["agents", "inventory", "wa_tokens"] as const;
export type MeterKey = (typeof METERS)[number];

export type PlanPrice = { currency: string; amount: number | null; interval: string; stripe: boolean };
export type PlanLimits = Partial<Record<"max_agents" | "max_inventory" | "monthly_wa_tokens", number | null>>;
export type CataloguePlan = {
  code: string;
  name: string;
  limits: PlanLimits;
  prices: PlanPrice[];
  upgradeable: boolean;
  contact_sales: boolean;
};
export type PlanCatalogue = { results: CataloguePlan[]; current_plan: string | null };

export type Meter = { used: number; limit: number | null; remaining: number | null; period?: string };
export type InvoiceRequest = { id: string; plan: string; status: string; requested_at: string; requested_by_name: string | null };
export type BillingUsage = {
  plan: string;
  limits: PlanLimits;
  usage: Partial<Record<MeterKey, Meter>>;
  gateway?: string;
  has_subscription?: boolean;
  invoice_request?: InvoiceRequest | null;
};

export type CheckoutAnswer =
  | { checkout_url: string }
  | { checkout_url: null; manual: true; plan: string; amount: number | null; currency: string; instructions?: string; request?: InvoiceRequest };

export const billingKeys = {
  // Same key as the Home plan card (features/home/api.ts usePlanUsage): one request, one cache entry.
  usage: (orgId: WorkspaceOrgId) => orgKey(orgId, "billing", "usage"),
  plans: (orgId: WorkspaceOrgId) => orgKey(orgId, "billing", "plans"),
  invoices: (orgId: WorkspaceOrgId) => orgKey(orgId, "billing", "invoices"),
};

export function useBillingUsage(orgId: WorkspaceOrgId, enabled = true) {
  return useQuery({
    queryKey: billingKeys.usage(orgId),
    queryFn: ({ signal }) => api.get<BillingUsage>("/billing/usage/", { signal }).then((r) => r.data),
    enabled,
  });
}

export function usePlanCatalogue(orgId: WorkspaceOrgId) {
  return useQuery({
    queryKey: billingKeys.plans(orgId),
    queryFn: ({ signal }) => api.get<PlanCatalogue>("/billing/plans/", { signal }).then((r) => r.data),
    staleTime: 5 * 60_000,
  });
}

export function useInvoices(orgId: WorkspaceOrgId) {
  return useQuery({
    queryKey: billingKeys.invoices(orgId),
    queryFn: ({ signal }) => api.get<{ invoices: BillingInvoice[] }>("/billing/invoices/", { signal }).then((r) => r.data.invoices),
  });
}

/** One Idempotency-Key per plan choice, so a double click starts one checkout. An invoice request is put in the
 * usage cache at once (the page shows it from there, so it survives a reload) and read again. */
export function useCheckout(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ plan, key }: { plan: string; key: string }) =>
      api.post<CheckoutAnswer>("/billing/checkout/", { plan }, { headers: { "Idempotency-Key": key } }).then((r) => r.data),
    onSuccess: (answer) => {
      if (!("manual" in answer) || !answer.request) return;
      qc.setQueryData<BillingUsage>(billingKeys.usage(orgId), (u) => (u ? { ...u, invoice_request: answer.request } : u));
      void qc.invalidateQueries({ queryKey: billingKeys.usage(orgId) });
    },
  });
}

/** UX-J11: the organization no longer wants the plan it asked an invoice for. */
export function useWithdrawInvoiceRequest(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.delete("/billing/invoice-request/").then(() => undefined),
    onSettled: () => {
      qc.setQueryData<BillingUsage>(billingKeys.usage(orgId), (u) => (u ? { ...u, invoice_request: null } : u));
      void qc.invalidateQueries({ queryKey: billingKeys.usage(orgId) });
    },
  });
}
export { newIdempotencyKey };

export function usePortal() {
  return useMutation({
    mutationFn: () => api.post<{ url: string }>("/billing/portal/").then((r) => r.data),
  });
}

/** After Stripe's return: the plan, usage and session (plan-dependent capabilities) are read again. */
export function useRefreshBilling(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useCallback(() => {
    void qc.invalidateQueries({ queryKey: billingKeys.usage(orgId) });
    void qc.invalidateQueries({ queryKey: billingKeys.plans(orgId) });
    void qc.invalidateQueries({ queryKey: billingKeys.invoices(orgId) });
  }, [qc, orgId]);
}

/**
 * The price row to show for a plan: the organization's market currency first, else the only row, else
 * none (the page then says the price is to be announced). Never converts.
 */
export function priceFor(plan: CataloguePlan, currency: string): PlanPrice | null {
  return plan.prices.find((p) => p.currency === currency) ?? (plan.prices.length === 1 ? plan.prices[0] : null);
}

/** Plan rank, for "upgrade" vs "current" vs lower plans. Unknown plans rank last. */
export function planRank(code: string): number {
  const i = (PLAN_CODES as readonly string[]).indexOf(code);
  return i === -1 ? PLAN_CODES.length : i;
}

/** Meter fill as a percentage, or null when there is no limit to measure against. */
export function meterPercent(m: Meter): number | null {
  if (m.limit === null) return null;
  return m.limit === 0 ? 100 : (m.used / m.limit) * 100;
}

/** Billing refusals the page explains in its own words (`billing.errors.<code>`). */
export const BILLING_ERROR_CODES = [
  "billing.forbidden",
  "billing.invalid_plan",
  "billing.not_configured",
  "billing.origin_not_allowed",
  "billing.no_subscription",
  "billing.provider_error",
  "billing.no_request",
] as const;

/** Leaves for Stripe (Checkout or the customer portal); an object so tests can replace it. */
export const stripeRedirect = { to: (url: string) => window.location.assign(url) };

/** Client-side pages over the (unpaged, at most 70-row) invoice list. */
export const INVOICE_PAGE_SIZE = 20;
