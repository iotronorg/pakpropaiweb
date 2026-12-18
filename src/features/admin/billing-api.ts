/**
 * FE-ADMIN-018 billing (SCR-ADM-041, `admin.billing` = backend `PlatformBilling`: super and billing admins).
 * Contracts in pakpropai `apps/billing/{admin_views,manual}.py` (FBG-040):
 *
 *   GET   billing/admin/invoices/?organization&from&to&limit&offset   {count, limit, offset, results}, newest payment first;
 *                                  `from` ≤ paid_at < `to`, instants.
 *   POST  billing/admin/invoices/  records a payment that was received and ACTIVATES the plan at once; 400
 *                                  `billing.invoice_invalid` (Stripe market …), 409 `billing.invoice_duplicate` (reference
 *                                  already recorded). No undo: nothing but the note changes later, nothing is deleted.
 *   PATCH billing/admin/invoices/{id}/ {note}
 *   GET   billing/admin/organizations/{id}/   plan, its limits and usage, market, gateway, currency, subscription, invoices,
 *                                  invoice_request (UX-J11)
 *   GET   billing/admin/invoice-requests/  UX-J11 (owner 2026-12-17): open invoice requests, oldest first (≤ 200)
 *                                  [{id, organization_id, organization_name, plan, status, requested_at, requested_by_name,
 *                                  currency, amount|null}]. Recording the organization's payment closes its request.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { dayBounds, wallToIso } from "@/features/calendar/time";
import {
  billingAdminInvoicesCreate,
  billingAdminInvoicesList,
  billingAdminInvoicesPartialUpdate,
  billingAdminOrganizationsRetrieve,
} from "@/lib/api/generated/endpoints/billing/billing";
import type { InvoiceCreateRequest } from "@/lib/api/generated/model/invoiceCreateRequest";
import type { ManualInvoice } from "@/lib/api/generated/model/manualInvoice";
import type { OrgBillingState } from "@/lib/api/generated/model/orgBillingState";
import { orgKeys } from "./orgs-api";
import { isUuid } from "./reports-api";

export type { ManualInvoice, OrgBillingState };

export const INVOICE_PAGE = 20;
/** The plans an invoice can pay for (`manual.PLANS`). */
export const INVOICE_PLANS = ["basic", "professional", "enterprise"] as const;
export const MAX_MONTHS = 24;

/* ── Filters (in the address) ─────────────────────────────────────────────── */

export type InvoiceFilters = { org: string; from: string; to: string; page: number };

const day = (v: string | null) => {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return "";
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v ? v : "";
};

export function readInvoiceFilters(s: URLSearchParams): InvoiceFilters {
  const org = s.get("org") ?? "";
  return { org: isUuid(org) ? org : "", from: day(s.get("from")), to: day(s.get("to")), page: Math.max(1, Number.parseInt(s.get("page") ?? "1", 10) || 1) };
}

/** Local days → the instants the backend compares with; `to` is included. */
export function invoiceParams(f: InvoiceFilters, timeZone?: string) {
  const noon = (d: string) => new Date(wallToIso(`${d}T12:00`, timeZone)!);
  return {
    limit: INVOICE_PAGE,
    offset: (f.page - 1) * INVOICE_PAGE,
    ...(f.org && { organization: f.org }),
    ...(f.from && { from: dayBounds(timeZone, noon(f.from)).start }),
    ...(f.to && { to: dayBounds(timeZone, noon(f.to)).end }),
  };
}

/* ── Queries ──────────────────────────────────────────────────────────────── */

const keys = {
  all: ["admin", "billing"] as const,
  invoices: (p: object) => [...keys.all, "invoices", p] as const,
  org: (id: string) => [...keys.all, "org", id] as const,
  requests: () => [...keys.all, "requests"] as const,
};

export type AdminInvoiceRequest = {
  id: string;
  organization_id: string;
  organization_name: string;
  plan: string;
  status: string;
  requested_at: string;
  requested_by_name: string | null;
  currency: string;
  amount: number | null;
};

export const useInvoiceRequests = (enabled = true) =>
  useQuery({
    queryKey: keys.requests(),
    queryFn: ({ signal }) => api.get<AdminInvoiceRequest[]>("/billing/admin/invoice-requests/", { signal }).then((r) => r.data),
    enabled,
  });

export function useInvoices(f: InvoiceFilters, timeZone?: string) {
  const params = invoiceParams(f, timeZone);
  return useQuery({
    queryKey: keys.invoices(params),
    queryFn: ({ signal }) => billingAdminInvoicesList(params, { signal }),
    placeholderData: keepPreviousData,
  });
}

export const useOrgBilling = (id: string) =>
  useQuery({ queryKey: keys.org(id), queryFn: ({ signal }) => billingAdminOrganizationsRetrieve(id, { signal }), enabled: id !== "" });

export function useRecordInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: InvoiceCreateRequest) => billingAdminInvoicesCreate(body),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.all });
      void qc.invalidateQueries({ queryKey: orgKeys.all }); // the plan shows on organizations too
    },
  });
}

export function useSaveNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) => billingAdminInvoicesPartialUpdate(id, { note }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
  });
}

/* ── Recording a payment ──────────────────────────────────────────────────── */

export type PaymentInput = { org: string; plan: string; months: string; amount: string; currency: string; reference: string; paid: string; note: string };
export type PaymentField = keyof PaymentInput;
export type PaymentProblem = "required" | "amount" | "currency" | "months" | "future";

const cleanAmount = (v: string) => v.replace(/[,\s]/g, "");

export function checkPayment(v: PaymentInput, today: string): Partial<Record<PaymentField, PaymentProblem>> {
  const out: Partial<Record<PaymentField, PaymentProblem>> = {};
  if (!isUuid(v.org)) out.org = "required";
  if (!(INVOICE_PLANS as readonly string[]).includes(v.plan)) out.plan = "required";
  const amount = cleanAmount(v.amount);
  if (!amount) out.amount = "required";
  else if (!/^\d{1,12}(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) out.amount = "amount";
  if (!/^[A-Za-z]{3}$/.test(v.currency.trim())) out.currency = "currency";
  const months = v.months.trim();
  if (!/^\d{1,2}$/.test(months) || Number(months) < 1 || Number(months) > MAX_MONTHS) out.months = "months";
  if (!v.reference.trim()) out.reference = "required";
  if (!day(v.paid)) out.paid = "required";
  else if (v.paid > today) out.paid = "future";
  return out;
}

export function paymentBody(v: PaymentInput, today: string, timeZone?: string): InvoiceCreateRequest {
  return {
    organization_id: v.org.trim(),
    plan: v.plan,
    months: Number(v.months),
    amount: cleanAmount(v.amount),
    currency: v.currency.trim().toUpperCase(),
    reference: v.reference.trim(),
    note: v.note.trim(),
    // Today: the backend's own "now". An earlier day: its noon, so it is that day in nearby zones too.
    ...(v.paid !== today && { paid_at: wallToIso(`${v.paid}T12:00`, timeZone)! }),
  };
}

/** The paid period the backend will set (`record_invoice`, in UTC days): after an unexpired invoice-paid one, else from today. */
export function expectedPeriod(sub: OrgBillingState["subscription"], months: number, now = new Date()): { start: string; end: string; continues: boolean } {
  const today = now.toISOString().slice(0, 10);
  const until = sub?.status === "active" && !sub.stripe && sub.current_period_end ? new Date(sub.current_period_end).toISOString().slice(0, 10) : "";
  const continues = until > today;
  const start = continues ? until : today;
  const [y, m, d] = start.split("-").map(Number) as [number, number, number];
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  const end = new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
  return { start, end, continues };
}
