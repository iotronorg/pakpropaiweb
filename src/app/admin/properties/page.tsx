"use client";
import { X, ChevronUp, ChevronDown } from "lucide-react";

import { useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getProperties, createProperty, updateProperty, deleteProperty,
  rescoreProperty, rescoreAllProperties, searchUsers,
  uploadPropertyImages, deletePropertyImage,
} from "@/lib/api";
import { Badge } from "@/components/ui/Badge";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { Pagination } from "@/components/ui/Pagination";
import { formatCurrency, formatDate } from "@/lib/utils";
import { LISTING_CATEGORIES, SIZE_UNITS, categoryLabel, listingSize } from "@/lib/listings";
import { Property, User } from "@/types";

// ── Option maps ───────────────────────────────────────────────────────────────

const LEGAL_STATUSES = [
  { value: "unverified", label: "Unverified" },
  { value: "pending",    label: "Pending"    },
  { value: "verified",   label: "Verified"   },
  { value: "disputed",   label: "Disputed"   },
];

const FURNISHED_STATUSES = [
  { value: "",               label: "— Not specified —" },
  { value: "furnished",      label: "Furnished"         },
  { value: "unfurnished",    label: "Unfurnished"       },
  { value: "semi_furnished", label: "Semi-Furnished"    },
];

const CONSTRUCTION_STATUSES = [
  { value: "",                   label: "— Not specified —"   },
  { value: "ready",              label: "Ready"               },
  { value: "builder",            label: "Builder / New"       },
  { value: "under_construction", label: "Under Construction"  },
];

// ── Blank form ────────────────────────────────────────────────────────────────

const BLANK_FORM = {
  title: "",
  description: "",
  city: "",
  location: "",
  size_value: "",
  size_unit: "marla",
  price: "",
  category: "residential",
  furnished_status: "",
  construction_status: "",
  legal_status: "unverified",
  assigned_agent: "",
  owner: "",            // UUID of the selected owner User
  owner_display: null as User | null,  // resolved user object (display only)
};

type PropertyForm = typeof BLANK_FORM;

// ── Property Images Section ───────────────────────────────────────────────────

function AiAnalysisSection({ analysis }: { analysis: Record<string, unknown> }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="col-span-2 border border-blue-100 rounded-lg bg-blue-50/40 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center justify-between px-4 py-2.5 text-start"
      >
        <span className="text-xs font-semibold text-blue-800">AI Analysis (Gemini)</span>
        {open ? <ChevronUp size={14} className="text-blue-400" aria-hidden="true" /> : <ChevronDown size={14} className="text-blue-400" aria-hidden="true" />}
      </button>
      {open && (
        <div className="px-4 pb-3 space-y-1.5 border-t border-blue-100">
          {Object.entries(analysis).map(([key, val]) => (
            <div key={key} className="flex justify-between items-start gap-4">
              <span className="text-xs text-blue-700 font-medium capitalize flex-shrink-0">{key.replace(/_/g, " ")}</span>
              <span className="text-xs text-[var(--text-muted)] text-right">
                {typeof val === "object" ? JSON.stringify(val) : String(val ?? "—")}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PropertyImagesSection({ propertyId, images }: {
  propertyId: string;
  images: { id: string; url: string; caption: string }[];
}) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const uploadMutation = useMutation({
    mutationFn: (files: File[]) => uploadPropertyImages(propertyId, files),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-properties"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (imageId: string) => deletePropertyImage(propertyId, imageId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-properties"] }),
  });

  return (
    <div className="mt-3">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
          Photos ({images.length})
        </p>
        <div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length > 0) uploadMutation.mutate(files);
              e.target.value = "";
            }}
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploadMutation.isPending}
            className="text-xs text-blue-600 hover:underline disabled:opacity-50"
          >
            {uploadMutation.isPending ? "Uploading..." : "+ Upload Photos"}
          </button>
        </div>
      </div>
      {images.length > 0 ? (
        <div className="grid grid-cols-3 gap-2">
          {images.map((img) => (
            <div key={img.id} className="relative group rounded-lg overflow-hidden bg-[var(--bg-subtle)] h-24">
              <img src={img.url} alt={img.caption || ""} className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => deleteMutation.mutate(img.id)}
                aria-label="Remove photo"
                className="absolute top-1 end-1 hidden group-hover:flex items-center justify-center w-6 h-6 rounded-full bg-red-500 text-white"
              >
                <X size={10} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-[var(--text-muted)] italic">No photos yet</p>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

const PAGE_SIZE = 20;

export default function PropertiesPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // Modal state
  const [showAdd,   setShowAdd]   = useState(false);
  const [editProp,  setEditProp]  = useState<Property | null>(null);
  const [detailProp, setDetailProp] = useState<Property | null>(null);
  const [deleteId,  setDeleteId]  = useState<string | null>(null);

  const [addForm,  setAddForm]  = useState<PropertyForm>(BLANK_FORM);
  const [editForm, setEditForm] = useState<PropertyForm>(BLANK_FORM);
  const [formError, setFormError] = useState("");

  const [rescoreMsg, setRescoreMsg] = useState<string | null>(null);

  // ── Queries ─────────────────────────────────────────────────────────────────

  const { data, isLoading } = useQuery({
    queryKey: ["admin-properties", search, page],
    queryFn:  () => getProperties({
      ...(search ? { search } : {}),
      page,
    }).then((r) => r.data),
  });

  const properties: Property[] = data?.results ?? [];
  const totalCount: number = data?.count ?? 0;

  // ── Mutations ────────────────────────────────────────────────────────────────

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin-properties"] });

  const addMutation = useMutation({
    mutationFn: (form: PropertyForm) =>
      createProperty(formToPayload(form)),
    onSuccess: () => { invalidate(); setShowAdd(false); setAddForm(BLANK_FORM); setFormError(""); },
    onError: (err: unknown) => setFormError(extractError(err)),
  });

  const editMutation = useMutation({
    mutationFn: ({ id, form }: { id: string; form: PropertyForm }) =>
      updateProperty(id, formToPayload(form)),
    onSuccess: () => { invalidate(); setEditProp(null); setFormError(""); },
    onError: (err: unknown) => setFormError(extractError(err)),
  });

  const verify = useMutation({
    mutationFn: (id: string) => updateProperty(id, { legal_status: "verified" }),
    onSuccess: invalidate,
  });

  const rescore = useMutation({
    mutationFn: (id: string) => rescoreProperty(id),
    onSuccess: invalidate,
  });

  const rescoreAll = useMutation({
    mutationFn: () => rescoreAllProperties(),
    onSuccess: () => {
      invalidate();
      setRescoreMsg("All properties queued for rescoring.");
      setTimeout(() => setRescoreMsg(null), 4000);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteProperty(id),
    onSuccess: () => { invalidate(); setDeleteId(null); },
  });

  // ── Helpers ──────────────────────────────────────────────────────────────────

  function openEdit(p: Property) {
    setEditProp(p);
    setEditForm({
      title:               p.title ?? "",
      description:         p.description ?? "",
      city:                p.city ?? "",
      location:            p.location ?? "",
      size_value:          p.size_value != null ? String(p.size_value) : "",
      size_unit:           p.size_unit ?? "marla",
      price:           p.price  != null ? String(p.price)  : "",
      category:            p.category ?? "residential",
      furnished_status:    p.furnished_status    ?? "",
      construction_status: p.construction_status ?? "",
      legal_status:        p.legal_status ?? "unverified",
      assigned_agent:      p.assigned_agent != null ? String(p.assigned_agent) : "",
      owner:               p.owner ?? "",
      owner_display:       p.owner_phone
        ? { id: p.owner ?? "", phone: p.owner_phone, name: null, role: "client", is_active: true, date_joined: "", last_active: null, ntn: null, cnic: null, is_filer: false } as User
        : null,
    });
    setFormError("");
  }

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">Properties</h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {isLoading ? "Loading…" : `${properties.length} listing${properties.length !== 1 ? "s" : ""}`}
              {" · "}create, verify, rescore and manage listings
            </p>
          </div>
          <div className="flex items-center gap-3">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search properties…"
              className="rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 w-56"
            />
            <button
              type="button"
              onClick={() => rescoreAll.mutate()}
              disabled={rescoreAll.isPending}
              className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-50 transition-colors"
            >
              {rescoreAll.isPending ? "Rescoring…" : "Rescore All"}
            </button>
            <button
              type="button"
              onClick={() => { setShowAdd(true); setAddForm(BLANK_FORM); setFormError(""); }}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              + Add Property
            </button>
          </div>
        </div>
        {rescoreMsg && (
          <p className="text-sm text-purple-700 bg-purple-50 border border-purple-100 rounded-lg px-4 py-2">
            {rescoreMsg}
          </p>
        )}
      </div>

      {/* Table */}
      {isLoading ? (
        <LoadingSpinner />
      ) : (
        <>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-start text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <th className="px-5 py-3">Ref No</th>
                <th className="px-5 py-3">Title</th>
                <th className="px-5 py-3">City</th>
                <th className="px-5 py-3">Price</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">AI Score</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Listed</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {properties.map((p) => (
                <tr key={p.id} className="hover:bg-[var(--bg-muted)]">
                  <td className="px-5 py-3 font-mono text-xs text-[var(--text-muted)] whitespace-nowrap">
                    {p.ref_no || "—"}
                  </td>
                  <td className="px-5 py-3 font-medium text-[var(--text-primary)] max-w-[200px] truncate">
                    {p.title || `Property #${p.id.slice(0, 8)}`}
                  </td>
                  <td className="px-5 py-3 text-[var(--text-muted)]">{p.city}</td>
                  <td className="px-5 py-3 text-[var(--text-muted)]">{p.price ? formatCurrency(p.price, p.currency) : "—"}</td>
                  <td className="px-5 py-3">
                    <Badge label={categoryLabel(p.category, p.subtype)} />
                  </td>
                  <td className="px-5 py-3 text-[var(--text-muted)]">
                    {p.ai_score != null ? `${p.ai_score}/100` : "—"}
                  </td>
                  <td className="px-5 py-3">
                    <Badge
                      label={p.legal_status}
                      variant={
                        p.legal_status === "verified" ? "green" :
                        p.legal_status === "disputed" ? "red"   : "yellow"
                      }
                    />
                  </td>
                  <td className="px-5 py-3 text-[var(--text-muted)] whitespace-nowrap">{formatDate(p.created_at)}</td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setDetailProp(p)}
                        className="text-xs px-2.5 py-1 rounded-md border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--bg-muted)] font-medium"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="text-xs px-2.5 py-1 rounded-md border border-[var(--border)] text-blue-600 hover:bg-blue-50 font-medium"
                      >
                        Edit
                      </button>
                      {p.legal_status !== "verified" && (
                        <button
                          type="button"
                          onClick={() => verify.mutate(p.id)}
                          disabled={verify.isPending}
                          className="text-xs px-2.5 py-1 rounded-md bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 font-medium"
                        >
                          Verify
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => rescore.mutate(p.id)}
                        disabled={rescore.isPending}
                        className="text-xs px-2.5 py-1 rounded-md bg-purple-100 text-purple-700 hover:bg-purple-200 disabled:opacity-50 font-medium"
                      >
                        Rescore
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(p.id)}
                        className="text-xs px-2.5 py-1 rounded-md border border-red-100 text-red-400 hover:bg-red-50 font-medium"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {properties.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-[var(--text-muted)]">
                    No properties found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={totalCount}
          onPage={(p) => { setPage(p); window.scrollTo(0, 0); }}
        />
        </>
      )}

      {/* ── Add Modal ─────────────────────────────────────────────────────────── */}
      {showAdd && (
        <Modal title="Add Property" onClose={() => setShowAdd(false)} wide>
          <PropertyForm
            form={addForm}
            onChange={setAddForm}
            error={formError}
            onSubmit={() => addMutation.mutate(addForm)}
            pending={addMutation.isPending}
            submitLabel="Create Property"
            onCancel={() => setShowAdd(false)}
          />
        </Modal>
      )}

      {/* ── Edit Modal ────────────────────────────────────────────────────────── */}
      {editProp && (
        <Modal title="Edit Property" onClose={() => setEditProp(null)} wide>
          <PropertyForm
            form={editForm}
            onChange={setEditForm}
            error={formError}
            onSubmit={() => editMutation.mutate({ id: editProp.id, form: editForm })}
            pending={editMutation.isPending}
            submitLabel="Save Changes"
            onCancel={() => setEditProp(null)}
          />
        </Modal>
      )}

      {/* ── Detail Modal ──────────────────────────────────────────────────────── */}
      {detailProp && (
        <Modal title="Property Details" onClose={() => setDetailProp(null)}>
          <div className="space-y-2 max-h-[70vh] overflow-y-auto pe-1">
            <DetailRow label="Ref No"      value={detailProp.ref_no} mono />
            <DetailRow label="Title"       value={detailProp.title} />
            <DetailRow label="Description" value={detailProp.description} />
            <DetailRow label="City"        value={detailProp.city} />
            <DetailRow label="Location"    value={detailProp.location} />
            <DetailRow label="Category"    value={categoryLabel(detailProp.category, detailProp.subtype)} />
            <DetailRow label="Size"        value={listingSize(detailProp)} />
            <DetailRow label="Price"       value={detailProp.price ? formatCurrency(detailProp.price, detailProp.currency) : undefined} />
            <DetailRow label="Furnished"   value={detailProp.furnished_status ?? undefined} />
            <DetailRow label="Construction" value={detailProp.construction_status ?? undefined} />
            <DetailRow label="Legal Status">
              <Badge
                label={detailProp.legal_status}
                variant={
                  detailProp.legal_status === "verified" ? "green" :
                  detailProp.legal_status === "disputed" ? "red"   : "yellow"
                }
              />
            </DetailRow>
            <DetailRow label="AI Score"    value={detailProp.ai_score != null ? `${detailProp.ai_score}/100` : undefined} />
            <DetailRow label="Risk Level"  value={detailProp.risk_level ?? undefined} />
            <DetailRow label="Agent ID"    value={detailProp.assigned_agent != null ? String(detailProp.assigned_agent) : undefined} />
            <DetailRow label="Owner Phone" value={detailProp.owner_phone ?? undefined} mono />
            <DetailRow label="Active">
              <Badge label={detailProp.is_active ? "Yes" : "No"} variant={detailProp.is_active ? "green" : "red"} />
            </DetailRow>
            <DetailRow label="Listed"      value={formatDate(detailProp.created_at)} />
            <DetailRow label="Updated"     value={formatDate(detailProp.updated_at)} />
            {detailProp.ai_analysis && Object.keys(detailProp.ai_analysis).length > 0 && (
              <AiAnalysisSection analysis={detailProp.ai_analysis} />
            )}
            <PropertyImagesSection propertyId={detailProp.id} images={detailProp.images ?? []} />
          </div>
        </Modal>
      )}

      {/* ── Delete Confirm ────────────────────────────────────────────────────── */}
      {deleteId && (
        <Modal title="Delete Property" onClose={() => setDeleteId(null)}>
          <p className="text-sm text-[var(--text-muted)] mb-3">
            Are you sure you want to permanently delete this property? This cannot be undone.
          </p>
          <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2 mb-5">
            All associated images, documents, and deal locks will be affected.
          </p>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setDeleteId(null)}
              className="px-4 py-2 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => deleteMutation.mutate(deleteId)}
              disabled={deleteMutation.isPending}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
              {deleteMutation.isPending ? "Deleting…" : "Delete"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ── Property form (shared by Add + Edit) ──────────────────────────────────────

function PropertyForm({
  form, onChange, error, onSubmit, pending, submitLabel, onCancel,
}: {
  form: PropertyForm;
  onChange: (f: PropertyForm) => void;
  error: string;
  onSubmit: () => void;
  pending: boolean;
  submitLabel: string;
  onCancel: () => void;
}) {
  const set = (key: keyof PropertyForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      onChange({ ...form, [key]: e.target.value });

  return (
    <div className="space-y-5 max-h-[75vh] overflow-y-auto pe-1">

      {/* Basic Info */}
      <Section label="Basic Info">
        <Field label="Title" required>
          <input
            type="text" value={form.title} onChange={set("title")}
            placeholder="e.g. 3-Bed Villa in Marina District"
            className={inputCls}
          />
        </Field>
        <Field label="Category" required>
          <select value={form.category} onChange={set("category")} className={inputCls}>
            {LISTING_CATEGORIES.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Description">
          <textarea
            value={form.description} onChange={set("description")} rows={3}
            placeholder="Brief description of the property…"
            className={inputCls}
          />
        </Field>
      </Section>

      {/* Location */}
      <Section label="Location">
        <div className="grid grid-cols-2 gap-3">
          <Field label="City" required>
            <input
              type="text" value={form.city} onChange={set("city")}
              placeholder="e.g. Dubai, London, Karachi"
              className={inputCls}
            />
          </Field>
          <Field label="Area / District" required>
            <input
              type="text" value={form.location} onChange={set("location")}
              placeholder="e.g. Downtown, Mayfair, Block E"
              className={inputCls}
            />
          </Field>
        </div>
      </Section>

      {/* Size & Price */}
      <Section label="Size & Price">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Size">
            <div className="flex gap-2">
              <input
                type="number" min="0" step="0.01"
                value={form.size_value} onChange={set("size_value")}
                placeholder="e.g. 5"
                aria-label="Size"
                className={inputCls}
              />
              <select value={form.size_unit} onChange={set("size_unit")} aria-label="Size unit" className={`${inputCls} w-32 shrink-0`}>
                {SIZE_UNITS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </Field>
          <Field label="Price">
            <input
              type="number" min="0"
              value={form.price} onChange={set("price")}
              placeholder="e.g. 1500000"
              className={inputCls}
            />
          </Field>
        </div>
      </Section>

      {/* Property Details */}
      <Section label="Property Details">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Furnished Status">
            <select value={form.furnished_status} onChange={set("furnished_status")} className={inputCls}>
              {FURNISHED_STATUSES.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Construction Status">
            <select value={form.construction_status} onChange={set("construction_status")} className={inputCls}>
              {CONSTRUCTION_STATUSES.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>
        </div>
      </Section>

      {/* Owner */}
      <Section label="Property Owner">
        <OwnerPicker
          selected={form.owner_display}
          onSelect={(u) => onChange({ ...form, owner: u?.id ?? "", owner_display: u ?? null })}
        />
      </Section>

      {/* Admin Controls */}
      <Section label="Admin Controls">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Legal Status">
            <select value={form.legal_status} onChange={set("legal_status")} className={inputCls}>
              {LEGAL_STATUSES.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Assigned Agent ID">
            <input
              type="number" min="1"
              value={form.assigned_agent} onChange={set("assigned_agent")}
              placeholder="Agent ID (optional)"
              className={inputCls}
            />
          </Field>
        </div>
      </Section>

      {error && (
        <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-3 pt-2 border-t border-[var(--border)]">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm text-[var(--text-muted)] hover:text-[var(--text-muted)]">
          Cancel
        </button>
        <button
          onClick={onSubmit}
          disabled={pending || !form.title || !form.city || !form.location}
          className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </div>
  );
}

// ── Shared sub-components ─────────────────────────────────────────────────────

function Modal({
  title, onClose, children, wide,
}: {
  title: string; onClose: () => void; children: React.ReactNode; wide?: boolean;
}) {
  const titleId = `prop-modal-${title.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={(e) => e.stopPropagation()} className={`w-full ${wide ? "max-w-2xl" : "max-w-md"} rounded-xl bg-[var(--bg-surface)] shadow-xl`}>
        <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-4">
          <h3 id={titleId} className="font-semibold text-[var(--text-primary)]">{title}</h3>
          <button type="button" onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] transition-colors" aria-label="Close"><X size={14} aria-hidden="true" /></button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-3">{label}</p>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-[var(--text-muted)] mb-1">
        {label}{required && <span className="text-red-500 ms-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}

function DetailRow({
  label, value, mono, children,
}: {
  label: string; value?: string | null; mono?: boolean; children?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between py-1.5 border-b border-[var(--border-subtle)] last:border-0">
      <span className="text-sm text-[var(--text-muted)] w-32 flex-shrink-0">{label}</span>
      {children ?? (
        <span className={`text-sm text-right ${mono ? "font-mono" : ""} ${!value ? "text-[var(--text-faint)]" : "text-[var(--text-primary)]"}`}>
          {value || "—"}
        </span>
      )}
    </div>
  );
}

// ── Owner Picker ──────────────────────────────────────────────────────────────

const ROLE_VARIANT: Record<string, "green" | "blue" | "yellow" | "gray"> = {
  agent:     "green",
  developer: "yellow",
  user:      "blue",
  admin:     "gray",
};

const ROLE_LABEL: Record<string, string> = {
  agent:     "Agent",
  developer: "Developer",
  user:      "Client",
  admin:     "Admin",
};

function OwnerPicker({
  selected,
  onSelect,
}: {
  selected: User | null;
  onSelect: (u: User | null) => void;
}) {
  const [query,   setQuery]   = useState("");
  const [results, setResults] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  async function handleSearch() {
    if (!query.trim()) return;
    setLoading(true);
    setSearched(true);
    try {
      const res = await searchUsers(query.trim());
      setResults(res.data?.results ?? []);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  if (selected) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-4 py-3">
        <div>
          <p className="text-sm font-medium text-[var(--text-primary)]">
            {selected.name || "—"}
            <Badge
              label={ROLE_LABEL[selected.role] ?? selected.role}
              variant={ROLE_VARIANT[selected.role] ?? "gray"}
            />
          </p>
          <p className="text-xs font-mono text-[var(--text-muted)] mt-0.5">{selected.phone}</p>
          {selected.email && <p className="text-xs text-[var(--text-muted)]">{selected.email}</p>}
        </div>
        <button
          type="button"
          onClick={() => { onSelect(null); setQuery(""); setResults([]); setSearched(false); }}
          className="text-xs text-red-400 hover:text-red-600 font-medium ms-4"
        >
          Remove
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-[var(--text-muted)]">Search by phone number or name to find the owner.</p>
      <div className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          placeholder="+1 555 123 4567 or name…"
          className={`${inputCls} flex-1`}
        />
        <button
          type="button"
          onClick={handleSearch}
          disabled={loading || !query.trim()}
          className="rounded-lg border border-[var(--border-strong)] px-4 py-2 text-sm font-medium text-[var(--text-muted)] hover:bg-[var(--bg-muted)] disabled:opacity-50 whitespace-nowrap"
        >
          {loading ? "Searching…" : "Search"}
        </button>
      </div>

      {searched && results.length === 0 && !loading && (
        <p className="text-xs text-[var(--text-muted)] py-1">No users found. Try a different phone or name.</p>
      )}

      {results.length > 0 && (
        <div className="rounded-lg border border-[var(--border)] divide-y divide-[var(--border)] max-h-48 overflow-y-auto">
          {results.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => { onSelect(u); setResults([]); setSearched(false); }}
              className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-blue-50 text-start transition-colors"
            >
              <div>
                <span className="text-sm font-medium text-[var(--text-primary)]">{u.name || "(no name)"}</span>
                <span className="ms-2">
                  <Badge label={ROLE_LABEL[u.role] ?? u.role} variant={ROLE_VARIANT[u.role] ?? "gray"} />
                </span>
                <p className="text-xs font-mono text-[var(--text-muted)]">{u.phone}</p>
              </div>
              <span className="text-xs text-blue-600 font-medium ms-3">Select</span>
            </button>
          ))}
        </div>
      )}

      <p className="text-xs text-[var(--text-faint)] italic">Leave empty to create an anonymous listing.</p>
    </div>
  );
}

// ── Utilities ─────────────────────────────────────────────────────────────────

const inputCls =
  "w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500";

function formToPayload(form: PropertyForm): Record<string, unknown> {
  return {
    title:               form.title,
    description:         form.description || undefined,
    city:                form.city,
    location:            form.location,
    category:            form.category,
    size_value:          form.size_value ? Number(form.size_value) : null,
    size_unit:           form.size_value ? form.size_unit : null,
    price:           form.price   ? Number(form.price)   : null,
    furnished_status:    form.furnished_status    || null,
    construction_status: form.construction_status || null,
    legal_status:        form.legal_status,
    assigned_agent:      form.assigned_agent ? Number(form.assigned_agent) : null,
    owner:               form.owner || null,
  };
}

function extractError(err: unknown): string {
  const d = (err as { response?: { data?: Record<string, unknown> } })?.response?.data;
  if (!d) return "Something went wrong.";
  const first = Object.values(d)[0];
  if (Array.isArray(first)) return String(first[0]);
  if (typeof first === "string") return first;
  return "Something went wrong.";
}
