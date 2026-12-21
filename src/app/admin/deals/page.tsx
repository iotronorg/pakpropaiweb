"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getDealLocks, confirmDealLock, cancelDealLock, createCheckout, getPayments, sellerConfirmDealLock, releaseDealLock, disputeDealLock } from "@/lib/api";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { formatDate, formatCurrency } from "@/lib/utils";
import { DealLock, DealLockStatus, Payment } from "@/types";

const STATUS_COLORS: Record<DealLockStatus, string> = {
  initiated: "bg-yellow-100 text-yellow-800",
  locked:    "bg-green-100 text-green-800",
  released:  "bg-indigo-100 text-indigo-800",
  cancelled: "bg-[var(--bg-subtle)] text-[var(--text-muted)]",
  disputed:  "bg-red-100 text-red-800",
  expired:   "bg-[var(--bg-subtle)] text-[var(--text-muted)]",
};

const GATEWAYS: Record<string, string> = {
  jazzcash:  "JazzCash (PK)",
  easypaisa: "EasyPaisa (PK)",
  safepay:   "Safepay (PK)",
  bsecure:   "bSecure (PK)",
  stripe:    "Stripe",
  card:      "Card",
  bank:      "Bank Transfer",
  manual:    "Manual",
};

interface ConfirmModalProps {
  deal: DealLock;
  onClose: () => void;
  onConfirm: (ref: string, notes: string) => void;
  loading: boolean;
}

function ConfirmModal({ deal, onClose, onConfirm, loading }: ConfirmModalProps) {
  const [ref, setRef]     = useState("");
  const [notes, setNotes] = useState("");

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-confirm-modal-title"
        className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-6 w-full max-w-md shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="admin-confirm-modal-title" className="text-lg font-semibold text-[var(--text-primary)] mb-1">Confirm Payment</h3>
        <p className="text-sm text-[var(--text-muted)] mb-4">
          {deal.property_title} — {formatCurrency(deal.token_amount, deal.currency)}
        </p>

        <label htmlFor="admin-payment-ref" className="block text-sm font-medium text-[var(--text-muted)] mb-1">
          Payment Reference <span aria-hidden="true">*</span><span className="sr-only">(required)</span>
        </label>
        <input
          id="admin-payment-ref"
          className="w-full border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-lg px-3 py-2 text-sm mb-3 outline-none focus:ring-2 focus:ring-blue-500 transition-all"
          placeholder="JazzCash TID / Bank Ref / Receipt No."
          value={ref}
          onChange={e => setRef(e.target.value)}
          autoFocus
        />

        <label htmlFor="admin-deal-notes" className="block text-sm font-medium text-[var(--text-muted)] mb-1">Admin Notes (optional)</label>
        <textarea
          id="admin-deal-notes"
          className="w-full border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-lg px-3 py-2 text-sm mb-4 resize-none outline-none focus:ring-2 focus:ring-blue-500 transition-all"
          rows={2}
          placeholder="Any notes for internal record…"
          value={notes}
          onChange={e => setNotes(e.target.value)}
        />

        <div className="flex gap-3 justify-end">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(ref, notes)}
            disabled={!ref.trim() || loading}
            className="px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
          >
            {loading ? "Confirming…" : "Confirm & Activate Lock"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminDealsPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [confirmDeal, setConfirmDeal]   = useState<DealLock | null>(null);
  const [cancelId, setCancelId]         = useState<string | null>(null);
  const [activeTab, setActiveTab]       = useState<"locks" | "payments">("locks");
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["deals", statusFilter],
    queryFn:  () => getDealLocks(statusFilter ? { status: statusFilter } : {}).then(r => r.data),
  });

  const { data: paymentsData } = useQuery({
    queryKey: ["payments"],
    queryFn:  () => getPayments().then(r => r.data),
    enabled:  activeTab === "payments",
  });

  const confirmMutation = useMutation({
    mutationFn: ({ id, ref, notes }: { id: string; ref: string; notes: string }) =>
      confirmDealLock(id, { payment_ref: ref, admin_notes: notes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["deals"] });
      setConfirmDeal(null);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => cancelDealLock(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["deals"] });
      setCancelId(null);
    },
  });

  const sellerConfirmMutation = useMutation({
    mutationFn: (id: string) => sellerConfirmDealLock(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["deals"] }),
  });

  const releaseMutation = useMutation({
    mutationFn: (id: string) => releaseDealLock(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["deals"] }),
  });

  const disputeMutation = useMutation({
    mutationFn: (id: string) => disputeDealLock(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["deals"] }),
  });

  async function handlePayOnline(dealId: string) {
    setCheckoutLoading(dealId);
    try {
      const res = await createCheckout(dealId, "safepay");
      const url = res.data?.checkout_url;
      if (url) window.open(url, "_blank", "noopener,noreferrer"); // KI-FE-131: the checkout page gets no handle on the console
    } catch {
      alert("Could not create checkout. Check Safepay credentials in settings.");
    } finally {
      setCheckoutLoading(null);
    }
  }

  const deals: DealLock[] = data?.results ?? [];
  const payments: Payment[] = paymentsData?.results ?? [];

  const tabs = [
    { label: "All",       value: "" },
    { label: "Pending",   value: "initiated" },
    { label: "Active",    value: "locked" },
    { label: "Released",  value: "released" },
    { label: "Disputed",  value: "disputed" },
    { label: "Expired",   value: "expired" },
    { label: "Cancelled", value: "cancelled" },
  ];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Deals & Payments</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">Manage deal locks and payment records</p>
        </div>
      </div>

      {/* Top-level tab: Locks / Payments */}
      <div className="flex gap-4 border-b">
        {(["locks", "payments"] as const).map(t => (
          <button
            key={t}
            onClick={() => setActiveTab(t)}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors capitalize ${
              activeTab === t
                ? "border-indigo-600 text-indigo-700"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-muted)]"
            }`}
          >
            {t === "locks" ? "🔒 Deal Locks" : "💳 Payments"}
          </button>
        ))}
      </div>

      {activeTab === "payments" && (
        <div>
          {payments.length === 0 ? (
            <div className="text-center py-16 text-[var(--text-muted)]">No payment records yet.</div>
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-[var(--bg-surface)]">
              <table className="w-full text-sm">
                <thead className="bg-[var(--bg-muted)] text-xs uppercase text-[var(--text-muted)]">
                  <tr>
                    {["Buyer", "Amount", "Gateway", "Status", "Reference", "Deal", "Date"].map(h => (
                      <th key={h} className="px-4 py-3 text-start font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {payments.map(p => (
                    <tr key={p.id} className="hover:bg-[var(--bg-muted)]">
                      <td className="px-4 py-3 font-mono text-xs">{p.user}</td>
                      <td className="px-4 py-3 font-semibold">{formatCurrency(p.amount, p.currency)}</td>
                      <td className="px-4 py-3 capitalize">{p.gateway}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                          p.status === "completed" ? "bg-green-100 text-green-700"
                          : p.status === "failed"  ? "bg-red-100 text-red-700"
                          : p.status === "refunded" ? "bg-purple-100 text-purple-700"
                          : "bg-yellow-100 text-yellow-700"
                        }`}>{p.status}</span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[var(--text-muted)]">{p.reference || "—"}</td>
                      <td className="px-4 py-3 font-mono text-xs">{p.deal_id ? p.deal_id.slice(0, 8).toUpperCase() : "—"}</td>
                      <td className="px-4 py-3 text-[var(--text-muted)]">{formatDate(p.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "locks" && <>

      {/* Filter tabs */}
      <div className="flex gap-2 border-b">
        {tabs.map(t => (
          <button
            key={t.value}
            onClick={() => setStatusFilter(t.value)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              statusFilter === t.value
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-muted)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><LoadingSpinner /></div>
      ) : deals.length === 0 ? (
        <div className="text-center py-16 text-[var(--text-muted)]">
          <p className="text-4xl mb-3">🔒</p>
          <p className="font-medium">No deal locks found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {deals.map(deal => (
            <div key={deal.id} className="bg-[var(--bg-surface)] rounded-xl border p-5 flex flex-col sm:flex-row sm:items-center gap-4">
              {/* Property info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUS_COLORS[deal.status]}`}>
                    {deal.status.toUpperCase()}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">{deal.initiated_via}</span>
                </div>
                <p className="font-semibold text-[var(--text-primary)] truncate">{deal.property_title}</p>
                <p className="text-sm text-[var(--text-muted)]">{deal.property_city}</p>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Buyer: <span className="font-mono">{deal.buyer_phone}</span>
                  {deal.agent_name && <> · Agent: {deal.agent_name}</>}
                </p>
              </div>

              {/* Amount + gateway */}
              <div className="text-right sm:text-start sm:min-w-[140px]">
                <p className="text-lg font-bold text-[var(--text-primary)]">{formatCurrency(deal.token_amount, deal.currency)}</p>
                <p className="text-xs text-[var(--text-muted)]">{GATEWAYS[deal.payment_gateway] ?? deal.payment_gateway}</p>
                {deal.payment_ref && (
                  <p className="text-xs text-[var(--text-muted)] font-mono mt-0.5">Ref: {deal.payment_ref}</p>
                )}
              </div>

              {/* Timer */}
              <div className="text-right sm:min-w-[120px]">
                {deal.status === "locked" && deal.hours_remaining !== null ? (
                  <div>
                    <p className={`text-sm font-bold ${deal.hours_remaining < 6 ? "text-red-600" : "text-green-600"}`}>
                      {deal.hours_remaining.toFixed(1)}h left
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">Expires {formatDate(deal.lock_expires_at!)}</p>
                  </div>
                ) : deal.status === "initiated" ? (
                  <p className="text-xs text-yellow-600 font-medium">Awaiting payment</p>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">{formatDate(deal.created_at)}</p>
                )}
              </div>

              {/* Actions */}
              <div className="flex gap-2 flex-shrink-0 flex-wrap">
                {deal.status === "initiated" && (
                  <>
                    <button
                      onClick={() => handlePayOnline(deal.id)}
                      disabled={checkoutLoading === deal.id}
                      className="px-3 py-1.5 text-xs bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {checkoutLoading === deal.id ? "..." : "💳 Pay Online"}
                    </button>
                    <button
                      onClick={() => setConfirmDeal(deal)}
                      className="px-3 py-1.5 text-xs bg-green-600 text-white rounded-lg hover:bg-green-700"
                    >
                      Confirm Manual
                    </button>
                  </>
                )}
                {deal.status === "locked" && (deal as DealLock & { seller_confirmed?: boolean }).seller_confirmed === false && (
                  <button
                    onClick={() => sellerConfirmMutation.mutate(deal.id)}
                    disabled={sellerConfirmMutation.isPending}
                    className="px-3 py-1.5 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                  >
                    {sellerConfirmMutation.isPending ? "…" : "Seller Confirm"}
                  </button>
                )}
                {deal.status === "locked" && (
                  <button
                    onClick={() => releaseMutation.mutate(deal.id)}
                    disabled={releaseMutation.isPending}
                    className="px-3 py-1.5 text-xs bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                    title="Mark deal as successfully completed"
                  >
                    {releaseMutation.isPending ? "…" : "Release"}
                  </button>
                )}
                {(deal.status === "locked" || deal.status === "initiated") && (
                  <button
                    onClick={() => disputeMutation.mutate(deal.id)}
                    disabled={disputeMutation.isPending}
                    className="px-3 py-1.5 text-xs bg-red-100 text-red-700 border border-red-200 rounded-lg hover:bg-red-200 disabled:opacity-50"
                    title="Flag this deal as disputed"
                  >
                    {disputeMutation.isPending ? "…" : "Dispute"}
                  </button>
                )}
                {(deal.status === "initiated" || deal.status === "locked") && (
                  <button
                    onClick={() => setCancelId(deal.id)}
                    disabled={cancelMutation.isPending && cancelId === deal.id}
                    className="px-3 py-1.5 text-xs border border-[var(--border-strong)] text-[var(--text-muted)] rounded-lg hover:bg-[var(--bg-muted)] disabled:opacity-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Confirm payment modal */}
      {confirmDeal && (
        <ConfirmModal
          deal={confirmDeal}
          onClose={() => setConfirmDeal(null)}
          loading={confirmMutation.isPending}
          onConfirm={(ref, notes) =>
            confirmMutation.mutate({ id: confirmDeal.id, ref, notes })
          }
        />
      )}

      {/* Cancel confirmation */}
      {cancelId && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-[var(--bg-surface)] rounded-xl p-6 w-full max-w-sm shadow-xl">
            <h3 className="font-semibold mb-2">Cancel Deal Lock?</h3>
            <p className="text-sm text-[var(--text-muted)] mb-4">This cannot be undone.</p>
            <div className="flex gap-3 justify-end">
              <button type="button" onClick={() => setCancelId(null)} className="px-4 py-2 text-sm text-[var(--text-muted)]">Keep</button>
              <button
                onClick={() => cancelMutation.mutate(cancelId)}
                disabled={cancelMutation.isPending}
                className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {cancelMutation.isPending ? "Cancelling..." : "Yes, Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}
      </>}
    </div>
  );
}
