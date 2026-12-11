"use client";
import { LegacyRedirect } from "@/components/layout/LegacyRedirect";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getLead, updateLead, getLeadConversations, sendLeadMessage,
  getAppointments, createAppointment, confirmAppointment,
  cancelAppointment, getAgentProfile, summarizeLead, suggestReplies,
  getLeadActivities, getLeadScoreHistory,
} from "@/lib/api";
import { Badge } from "@/components/ui/Badge";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { formatDate, formatCurrency } from "@/lib/utils";
import type { Lead, ConversationMessage, Appointment, AppointmentStatus, AgentProfile } from "@/types";
import { ScoreGauge } from "@/components/leads/ScoreGauge";
import { ScoreFactorBars } from "@/components/leads/ScoreFactorBars";

const STATUS_OPTIONS = ["new", "warm", "qualified", "cold"] as const;
const STATUS_COLORS: Record<string, "blue" | "yellow" | "green" | "gray"> = {
  new: "blue", warm: "yellow", qualified: "green", cold: "gray",
};
const APPT_COLORS: Record<AppointmentStatus, "green" | "yellow" | "red" | "gray" | "blue"> = {
  scheduled: "yellow", confirmed: "blue", completed: "green", cancelled: "red", rescheduled: "gray",
};


function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
      <h3 className="text-sm font-semibold text-[var(--text-muted)] mb-4">{title}</h3>
      {children}
    </div>
  );
}

const ACTION_COLORS: Record<string, string> = {
  created:   "bg-blue-100 text-blue-700",
  assigned:  "bg-purple-100 text-purple-700",
  status:    "bg-yellow-100 text-yellow-700",
  note:      "bg-[var(--bg-subtle)] text-[var(--text-muted)]",
  contacted: "bg-green-100 text-green-700",
  scored:    "bg-orange-100 text-orange-700",
  deal_lock: "bg-red-100 text-red-700",
};

function ActivitySection({
  activities,
  scoreHistory,
}: {
  activities: Array<{ id: number; action: string; notes: string; meta: Record<string, unknown>; actor_phone: string | null; actor_name: string | null; created_at: string }>;
  scoreHistory: Array<{ id: number; old_score: number; new_score: number; reason: string; changed_by_phone: string | null; created_at: string }>;
}) {
  const [tab, setTab] = useState<"activity" | "score">("activity");

  if (activities.length === 0 && scoreHistory.length === 0) return null;

  return (
    <div className="mt-8 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)]">
      <div className="flex gap-1 border-b border-[var(--border)] px-4 pt-3">
        {(["activity", "score"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === t
                ? "border-blue-500 text-blue-600"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-muted)]"
            }`}
          >
            {t === "activity" ? `Activity (${activities.length})` : `Score History (${scoreHistory.length})`}
          </button>
        ))}
      </div>

      <div className="p-5">
        {tab === "activity" && (
          <div className="space-y-3">
            {activities.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)] text-center py-4">No activity recorded yet</p>
            ) : (
              activities.map((a) => (
                <div key={a.id} className="flex items-start gap-3">
                  <span className={`mt-0.5 text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${ACTION_COLORS[a.action] ?? "bg-[var(--bg-subtle)] text-[var(--text-muted)]"}`}>
                    {a.action.replace("_", " ")}
                  </span>
                  <div className="flex-1 min-w-0">
                    {a.notes && <p className="text-sm text-[var(--text-muted)]">{a.notes}</p>}
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {a.actor_name || a.actor_phone || "System"} · {formatDate(a.created_at)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "score" && (
          <div className="space-y-3">
            {scoreHistory.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)] text-center py-4">No score changes recorded yet</p>
            ) : (
              scoreHistory.map((s) => (
                <div key={s.id} className="flex items-center gap-3">
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-sm font-bold text-[var(--text-muted)]">{s.old_score}</span>
                    <span className="text-[var(--text-faint)]">→</span>
                    <span className={`text-sm font-bold ${s.new_score > s.old_score ? "text-green-600" : s.new_score < s.old_score ? "text-red-500" : "text-[var(--text-muted)]"}`}>
                      {s.new_score}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    {s.reason && <p className="text-xs text-[var(--text-muted)]">{s.reason}</p>}
                    <p className="text-xs text-[var(--text-muted)]">
                      {s.changed_by_phone || "System"} · {formatDate(s.created_at)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const [notes, setNotes] = useState("");
  const [notesEditing, setNotesEditing] = useState(false);
  const [message, setMessage] = useState("");
  const [showBookModal, setShowBookModal] = useState(false);
  const [apptForm, setApptForm] = useState({
    scheduled_at: "", duration_minutes: "60", notes: "",
  });
  const [summary, setSummary] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [suggesting, setSuggesting] = useState(false);

  // ── Queries ────────────────────────────────────────────────────────────────
  const { data: lead, isLoading } = useQuery({
    queryKey: ["lead", id],
    queryFn: () => getLead(id).then((r) => r.data as Lead),
    enabled: !!id,
  });

  const { data: profile } = useQuery({
    queryKey: ["agent-profile"],
    queryFn: () => getAgentProfile().then((r) => r.data as AgentProfile),
  });

  const { data: msgData, isLoading: msgsLoading } = useQuery({
    queryKey: ["lead-conversations", id],
    queryFn: () => getLeadConversations(id).then((r) => r.data),
    refetchInterval: 8000,
    enabled: !!id,
  });

  const { data: apptData } = useQuery({
    queryKey: ["lead-appointments", id],
    queryFn: () => getAppointments({ lead: id }).then((r) => r.data),
    enabled: !!id,
  });

  const { data: activitiesData } = useQuery({
    queryKey: ["lead-activities", id],
    queryFn: () => getLeadActivities(id).then((r) => r.data),
    enabled: !!id,
  });

  const { data: scoreHistoryData } = useQuery({
    queryKey: ["lead-score-history", id],
    queryFn: () => getLeadScoreHistory(id).then((r) => r.data),
    enabled: !!id,
  });

  const messages: ConversationMessage[] = msgData ?? [];
  const appointments: Appointment[] = apptData?.results ?? apptData ?? [];
  const activities: Array<{ id: number; action: string; notes: string; meta: Record<string, unknown>; actor_phone: string | null; actor_name: string | null; created_at: string }> = activitiesData ?? [];
  const scoreHistory: Array<{ id: number; old_score: number; new_score: number; reason: string; changed_by_phone: string | null; created_at: string }> = scoreHistoryData ?? [];

  // ── Mutations ──────────────────────────────────────────────────────────────
  const statusMutation = useMutation({
    mutationFn: (s: string) => updateLead(id, { status: s }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lead", id] }),
  });

  const notesMutation = useMutation({
    mutationFn: (n: string) => updateLead(id, { notes: n }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lead", id] });
      setNotesEditing(false);
    },
  });

  const sendMutation = useMutation({
    mutationFn: (body: string) => sendLeadMessage(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lead-conversations", id] });
      setMessage("");
    },
  });

  const bookMutation = useMutation({
    mutationFn: () => createAppointment({
      lead: id,
      agent: profile?.id,
      scheduled_at: apptForm.scheduled_at,
      duration_minutes: Number(apptForm.duration_minutes),
      notes: apptForm.notes,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lead-appointments", id] });
      setShowBookModal(false);
      setApptForm({ scheduled_at: "", duration_minutes: "60", notes: "" });
    },
  });

  const confirmApptMutation = useMutation({
    mutationFn: (apptId: string) => confirmAppointment(apptId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lead-appointments", id] }),
  });

  const cancelApptMutation = useMutation({
    mutationFn: (apptId: string) => cancelAppointment(apptId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lead-appointments", id] }),
  });

  async function handleSummarize() {
    setSummarizing(true);
    setSummary(null);
    try {
      const r = await summarizeLead(id);
      setSummary(r.data.summary);
    } catch {
      setSummary("Could not generate summary — AI unavailable.");
    } finally {
      setSummarizing(false);
    }
  }

  async function handleSuggestReplies() {
    setSuggesting(true);
    setSuggestions([]);
    try {
      const r = await suggestReplies(id);
      setSuggestions(r.data.suggestions ?? []);
    } catch {
      setSuggestions([]);
    } finally {
      setSuggesting(false);
    }
  }

  // ── Loading ────────────────────────────────────────────────────────────────
  if (isLoading) {
    return <div className="flex justify-center py-20"><LoadingSpinner /></div>;
  }
  if (!lead) {
    return (
      <div className="py-20 text-center text-[var(--text-muted)]">
        <p className="text-4xl mb-3">📋</p>
        <p className="font-medium">Lead not found</p>
        <button type="button" onClick={() => router.back()} className="mt-4 text-sm text-blue-600 hover:underline">
          ← Back to leads
        </button>
      </div>
    );
  }

  const inputCls = "w-full rounded-lg border border-[var(--border)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500";

  return (
    <div className="space-y-6 pb-10 max-w-6xl">

      {/* Back + header */}
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => router.back()} className="text-[var(--text-muted)] hover:text-[var(--text-muted)] text-sm">
          ← Back
        </button>
      </div>

      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">{lead.name || lead.phone}</h1>
          <p className="text-sm text-[var(--text-muted)] font-mono mt-0.5">{lead.phone}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {lead.wa_session_id && (
            <>
              <button
                onClick={() => router.push(`/agent/leads/${id}/live-chat`)}
                className="px-4 py-1.5 bg-green-600 hover:bg-green-700 text-white text-xs font-semibold rounded-md transition-colors"
              >
                Live Chat
              </button>
              <button
                onClick={() => router.push(`/agent/leads/${id}/copilot`)}
                className="px-4 py-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold rounded-md transition-colors"
              >
                Co-Pilot
              </button>
            </>
          )}
          <span className="text-xs text-[var(--text-muted)]">Status:</span>
          {STATUS_OPTIONS.map((s) => (
            <button
              key={s}
              disabled={statusMutation.isPending}
              onClick={() => statusMutation.mutate(s)}
              className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition-colors ${
                lead.status === s
                  ? "bg-blue-600 text-white"
                  : "bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── Left column: info + notes ──────────────────────────────────── */}
        <div className="lg:col-span-1 space-y-4">

          <Section title="Lead Information">
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs text-[var(--text-muted)]">Status</span>
                <Badge label={lead.status} variant={STATUS_COLORS[lead.status] ?? "gray"} />
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-[var(--text-muted)]">Intent</span>
                <span className="text-xs font-medium text-[var(--text-muted)] capitalize">{lead.intent ?? "—"}</span>
              </div>
              <div>
                <span className="text-xs text-[var(--text-muted)]">Intent Score</span>
                <div className="mt-3 flex flex-col gap-3">
                  <ScoreGauge score={lead.intent_score ?? null} />
                  <ScoreFactorBars factors={lead.score_factors ?? null} />
                </div>
              </div>
              <div className="flex justify-between">
                <span className="text-xs text-[var(--text-muted)]">Location</span>
                <span className="text-xs font-medium text-[var(--text-muted)]">{lead.location_interest ?? "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs text-[var(--text-muted)]">Budget Min</span>
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  {lead.budget_min && lead.budget_currency ? formatCurrency(lead.budget_min, lead.budget_currency) : "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs text-[var(--text-muted)]">Budget Max</span>
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  {lead.budget_max && lead.budget_currency ? formatCurrency(lead.budget_max, lead.budget_currency) : "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs text-[var(--text-muted)]">Assigned To</span>
                <span className="text-xs font-medium text-[var(--text-muted)]">{lead.assigned_agent_name ?? "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs text-[var(--text-muted)]">Source</span>
                <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${
                  lead.source === "whatsapp" ? "bg-green-50 text-green-700"
                  : lead.source === "web"    ? "bg-blue-50 text-blue-700"
                  : lead.source === "manual" ? "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                  : "bg-[var(--bg-muted)] text-[var(--text-muted)]"
                }`}>
                  {lead.source ?? "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs text-[var(--text-muted)]">Created</span>
                <span className="text-xs text-[var(--text-muted)]">{formatDate(lead.created_at)}</span>
              </div>
            </div>
          </Section>

          {lead.intent_signals && Object.keys(lead.intent_signals).length > 0 && (
            <Section title="AI Scoring Signals">
              <div className="space-y-1.5">
                {Object.entries(lead.intent_signals).map(([key, val]) => (
                  <div key={key} className="flex justify-between items-center">
                    <span className="text-xs text-[var(--text-muted)] capitalize">{key.replace(/_/g, " ")}</span>
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      {typeof val === "number" ? val : String(val)}
                    </span>
                  </div>
                ))}
              </div>
            </Section>
          )}

          <Section title="Notes">
            {notesEditing ? (
              <div className="space-y-2">
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={4}
                  className={inputCls}
                  placeholder="Add internal notes…"
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => notesMutation.mutate(notes)}
                    disabled={notesMutation.isPending}
                    className="flex-1 py-1.5 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                  >
                    {notesMutation.isPending ? "Saving…" : "Save"}
                  </button>
                  <button
                    onClick={() => setNotesEditing(false)}
                    className="flex-1 py-1.5 text-xs border border-[var(--border)] text-[var(--text-muted)] rounded-lg hover:bg-[var(--bg-muted)]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <p className="text-sm text-[var(--text-muted)] whitespace-pre-wrap min-h-[60px]">
                  {lead.notes || <span className="text-[var(--text-faint)]">No notes yet</span>}
                </p>
                <button
                  onClick={() => { setNotes(lead.notes || ""); setNotesEditing(true); }}
                  className="mt-2 text-xs text-blue-600 hover:underline"
                >
                  {lead.notes ? "Edit notes" : "+ Add note"}
                </button>
              </div>
            )}
          </Section>

          {/* Appointments */}
          <Section title="Appointments">
            <div className="space-y-2 mb-3">
              {appointments.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No appointments booked</p>
              ) : (
                appointments.map((a) => (
                  <div key={a.id} className="rounded-lg border border-[var(--border)] p-3">
                    <div className="flex items-center justify-between mb-1">
                      <Badge label={a.status} variant={APPT_COLORS[a.status]} />
                      <span className="text-xs text-[var(--text-muted)]">{formatDate(a.scheduled_at)}</span>
                    </div>
                    {a.property_title && (
                      <p className="text-xs text-[var(--text-muted)]">{a.property_title}</p>
                    )}
                    {a.notes && <p className="text-xs text-[var(--text-muted)] mt-1">{a.notes}</p>}
                    {a.status === "scheduled" && (
                      <div className="flex gap-1.5 mt-2">
                        <button
                          onClick={() => confirmApptMutation.mutate(a.id)}
                          className="text-xs px-2 py-0.5 bg-blue-600 text-white rounded"
                        >
                          Confirm
                        </button>
                        <button
                          onClick={() => cancelApptMutation.mutate(a.id)}
                          className="text-xs px-2 py-0.5 bg-red-50 text-red-600 border border-red-200 rounded"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
            <button
              onClick={() => setShowBookModal(true)}
              className="w-full py-1.5 text-xs border border-dashed border-blue-300 text-blue-600 rounded-lg hover:bg-blue-50"
            >
              + Book Appointment
            </button>
          </Section>
        </div>

        {/* ── Right column: conversation ─────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-4">

          {/* AI Summary panel */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-[var(--text-muted)]">AI Summary</h3>
              <button
                onClick={handleSummarize}
                disabled={summarizing || messages.length === 0}
                className="flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-medium text-purple-700 hover:bg-purple-100 disabled:opacity-40 transition-colors"
              >
                {summarizing ? "Summarizing…" : "✨ Summarize"}
              </button>
            </div>
            {summary ? (
              <p className="text-sm text-[var(--text-muted)] leading-relaxed whitespace-pre-wrap">{summary}</p>
            ) : (
              <p className="text-sm text-[var(--text-muted)]">
                {messages.length === 0
                  ? "No conversation to summarize yet."
                  : "Click Summarize to get an AI-written overview of this lead's conversation."}
              </p>
            )}
          </div>

          <Section title="WhatsApp Conversation">
            <div className="flex flex-col h-[500px]">
              {/* Messages */}
              <div className="flex-1 overflow-y-auto space-y-3 pe-1 mb-4">
                {msgsLoading ? (
                  <div className="flex justify-center py-8"><LoadingSpinner /></div>
                ) : messages.length === 0 ? (
                  <p className="text-center text-sm text-[var(--text-muted)] py-10">No messages yet</p>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className={`flex ${m.direction === "outbound" ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${
                          m.direction === "outbound"
                            ? "bg-blue-600 text-white rounded-br-sm"
                            : "bg-[var(--bg-subtle)] text-[var(--text-primary)] rounded-bl-sm"
                        }`}
                      >
                        <p className="leading-snug">{m.body}</p>
                        <p className={`text-xs mt-1 ${m.direction === "outbound" ? "text-blue-200" : "text-[var(--text-muted)]"}`}>
                          {m.sender_name
                            ? `${m.sender_name} · ${formatDate(m.created_at)}`
                            : formatDate(m.created_at)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Smart reply suggestions */}
              {suggestions.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-2">
                  {suggestions.map((s, i) => (
                    <button
                      key={i}
                      onClick={() => setMessage(s)}
                      className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs text-blue-700 hover:bg-blue-100 transition-colors text-start max-w-full truncate"
                      title={s}
                    >
                      {s}
                    </button>
                  ))}
                  <button
                    onClick={() => setSuggestions([])}
                    className="rounded-full border border-[var(--border)] px-2.5 py-1.5 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
                  >
                    ×
                  </button>
                </div>
              )}

              {/* Composer */}
              <div className="space-y-2 pt-3 border-t border-[var(--border)]">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && message.trim()) {
                        e.preventDefault();
                        sendMutation.mutate(message.trim());
                      }
                    }}
                    placeholder="Type a WhatsApp message…"
                    className="flex-1 rounded-lg border border-[var(--border)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    onClick={() => message.trim() && sendMutation.mutate(message.trim())}
                    disabled={sendMutation.isPending || !message.trim()}
                    className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-40 transition-colors"
                  >
                    Send
                  </button>
                </div>
                <button
                  onClick={handleSuggestReplies}
                  disabled={suggesting || messages.length === 0}
                  className="text-xs text-purple-600 hover:underline disabled:opacity-40"
                >
                  {suggesting ? "Thinking…" : "✨ Suggest replies"}
                </button>
              </div>
            </div>
          </Section>
        </div>
      </div>

      {/* ── Activity section ────────────────────────────────────────────────── */}
      <ActivitySection activities={activities} scoreHistory={scoreHistory} />

      {/* ── Book appointment modal ─────────────────────────────────────────── */}
      {showBookModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-[var(--bg-surface)] rounded-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-[var(--text-primary)]">Book Appointment</h2>
              <button type="button" onClick={() => setShowBookModal(false)} className="text-[var(--text-muted)] hover:text-[var(--text-muted)] text-xl">×</button>
            </div>
            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] mb-1 block">Date & Time</label>
              <input
                type="datetime-local"
                value={apptForm.scheduled_at}
                onChange={(e) => setApptForm((f) => ({ ...f, scheduled_at: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] mb-1 block">Duration (minutes)</label>
              <select
                value={apptForm.duration_minutes}
                onChange={(e) => setApptForm((f) => ({ ...f, duration_minutes: e.target.value }))}
                className={inputCls}
              >
                {[30, 60, 90, 120].map((d) => (
                  <option key={d} value={d}>{d} minutes</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] mb-1 block">Notes (optional)</label>
              <textarea
                value={apptForm.notes}
                onChange={(e) => setApptForm((f) => ({ ...f, notes: e.target.value }))}
                rows={2}
                className={inputCls}
                placeholder="Location, instructions, etc."
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => bookMutation.mutate()}
                disabled={bookMutation.isPending || !apptForm.scheduled_at}
                className="flex-1 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {bookMutation.isPending ? "Booking…" : "Book Appointment"}
              </button>
              <button
                onClick={() => setShowBookModal(false)}
                className="flex-1 py-2 text-sm border border-[var(--border)] text-[var(--text-muted)] rounded-lg hover:bg-[var(--bg-muted)]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** FE-LEG-001 (owner 2026-12-11): the /w lead page (FE-CRM-002) replaces this page for members of an organization. */
export default function LeadDetailPageRoute() {
  const { id } = useParams<{ id: string }>();
  return (
    <LegacyRedirect to={(orgId) => `/w/${orgId}/leads/${encodeURIComponent(id)}`}>
      <LeadDetailPage />
    </LegacyRedirect>
  );
}
