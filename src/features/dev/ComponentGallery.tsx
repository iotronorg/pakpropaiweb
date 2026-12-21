"use client";

/**
 * Component gallery for visual review of design-system primitives
 * (FE-FOUND-019). Development only; no API calls. Toggle LTR/RTL to check
 * logical-property layout.
 */
import { Archive, Inbox, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog, Dialog, DialogContent, DialogTrigger } from "@/components/ui/Dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/DropdownMenu";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Select } from "@/components/ui/Select";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/Sheet";
import { Skeleton, SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge, statusTone, type StatusDomain } from "@/components/ui/StatusBadge";
import { Alert, Card, CardHeader, IconButton } from "@/components/ui/Surface";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { ToastProvider, useToast } from "@/components/ui/Toast";
import { Tooltip, TooltipProvider } from "@/components/ui/Tooltip";
import { ApiError } from "@/lib/api/errors";
import { formatArea, formatDateTime, formatMoney, formatRelative } from "@/lib/format";
import { Batch3Demo } from "./Batch3Demo";
import { FormDemo } from "./FormDemo";

const STATUSES: Record<StatusDomain, string[]> = {
  listing: ["draft", "pending_review", "published", "under_offer", "sold", "expired", "suspended"],
  lead: ["new", "warm", "qualified", "cold", "blocked_malicious"],
  routing: ["ai_queue", "org_queue", "agent_assigned", "closed"],
  appointment: ["scheduled", "confirmed", "completed", "cancelled", "no_show", "rescheduled"],
  offer: ["open", "countered", "accepted", "rejected", "withdrawn"],
  verification: ["verified", "pending", "unverified", "disputed"],
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-default">{title}</h2>
      {children}
    </section>
  );
}

function ToastDemo() {
  const toast = useToast();
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" onClick={() => toast({ title: "Listing archived", action: { label: "Undo", onClick: () => toast({ tone: "info", title: "Restored" }) } })}>
        Success toast
      </Button>
      <Button variant="secondary" onClick={() => toast({ tone: "error", title: "Couldn't save", description: "This time slot was just taken. Pick another time." })}>
        Error toast
      </Button>
    </div>
  );
}

export function ComponentGallery() {
  const [dir, setDir] = useState<"ltr" | "rtl">("ltr");
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <TooltipProvider>
      <ToastProvider>
        <main id="main-content" dir={dir} className="min-h-dvh bg-canvas text-default">
          <div className="mx-auto max-w-[1100px] space-y-10 px-4 py-8 md:px-6">
            <header className="flex flex-wrap items-center gap-4">
              <div className="flex-1">
                <h1 className="text-2xl font-semibold">Design system gallery</h1>
                <p className="text-sm text-muted">Development only · FRONTEND_DESIGN_SYSTEM primitives</p>
              </div>
              <Tabs value={dir} onValueChange={(v) => setDir(v as "ltr" | "rtl")}>
                <TabsList variant="segmented" aria-label="Direction">
                  <TabsTrigger value="ltr">LTR</TabsTrigger>
                  <TabsTrigger value="rtl">RTL</TabsTrigger>
                </TabsList>
              </Tabs>
            </header>

            <Section title="Buttons">
              <div className="flex flex-wrap items-center gap-2">
                <Button icon={<Plus aria-hidden className="size-4" />}>Create listing</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="danger">Delete</Button>
                <Button variant="link">View details</Button>
                <Button loading>Saving</Button>
                <Button disabled>Disabled</Button>
                <Button size="sm">Small</Button>
                <Button size="lg">Large</Button>
                <Tooltip content="Edit listing">
                  <IconButton aria-label="Edit listing" variant="outline">
                    <Pencil aria-hidden />
                  </IconButton>
                </Tooltip>
              </div>
            </Section>

            <Section title="Status badges">
              <div className="space-y-2">
                {Object.entries(STATUSES).map(([domain, values]) => (
                  <div key={domain} className="flex flex-wrap items-center gap-2">
                    <span className="w-24 text-xs font-medium text-subtle">{domain}</span>
                    {values.map((v) => (
                      <StatusBadge key={v} tone={statusTone(domain as StatusDomain, v)} label={v.replace(/_/g, " ")} />
                    ))}
                  </div>
                ))}
                <div className="flex gap-2 ps-26">
                  <StatusBadge tone="ai" variant="solid" label="AI" />
                  <StatusBadge tone="sponsored" variant="solid" label="Sponsored" />
                </div>
              </div>
            </Section>

            <Section title="Alerts">
              <div className="grid gap-2">
                <Alert tone="info" title="Syncing listings">Last updated 12:04.</Alert>
                <Alert tone="success" title="WhatsApp connected" />
                <Alert tone="warning" title="WhatsApp is in sandbox mode" action={<Button size="sm" variant="secondary">Go live</Button>}>
                  Only test numbers can message you.
                </Alert>
                <Alert tone="danger" title="WhatsApp disconnected">Reconnect to keep receiving enquiries.</Alert>
              </div>
            </Section>

            <Section title="Cards, empty, error, loading">
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader
                    title="Viewings this week"
                    description="Confirmed and pending"
                    actions={
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <IconButton aria-label="More actions">
                            <MoreHorizontal aria-hidden />
                          </IconButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuItem icon={<Pencil />}>Edit</DropdownMenuItem>
                          <DropdownMenuItem icon={<Archive />}>Archive</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem icon={<Trash2 />} destructive onSelect={() => setConfirmOpen(true)}>
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    }
                  />
                  <EmptyState
                    icon={<Inbox />}
                    title="No viewings this week"
                    description="Set your availability so clients can book."
                    action={<Button variant="secondary">Set availability</Button>}
                  />
                </Card>
                <Card>
                  <ErrorState error={new ApiError({ status: 409, code: "conflict", message: "This time slot was just taken. Pick another time.", requestId: "3f2a91c0" })} onRetry={() => {}} />
                </Card>
                <Card className="p-4">
                  <Skeleton className="mb-3 h-5 w-40" />
                  <SkeletonRows rows={3} />
                </Card>
                <Card className="space-y-1 p-4 text-sm tabular-nums">
                  <p>{formatMoney(12500000, "PKR")} · {formatMoney(12500000, "PKR", { compact: true })}</p>
                  <p>{formatMoney(120000, "AED", { period: "year" })} · {formatMoney(1250000, "AED", { compact: true })}</p>
                  <p>{formatArea(10, "marla")} · {formatArea(1250, "sqft")}</p>
                  <p>{formatDateTime("2026-12-03T10:00:00Z", { timeZone: "Asia/Karachi", withZone: true })}</p>
                  <p className="text-muted">{formatRelative("2026-12-03T08:00:00Z", { now: new Date("2026-12-03T10:00:00Z") })}</p>
                </Card>
              </div>
            </Section>

            <Section title="Form inputs">
              <Card className="p-4 md:p-6">
                <FormDemo />
              </Card>
            </Section>

            <Section title="Tabs, select">
              <Card className="p-4">
                <Tabs defaultValue="overview">
                  <TabsList aria-label="Lead sections">
                    <TabsTrigger value="overview">Overview</TabsTrigger>
                    <TabsTrigger value="conversation">Conversation</TabsTrigger>
                    <TabsTrigger value="tasks" count={3}>Tasks</TabsTrigger>
                  </TabsList>
                  <TabsContent value="overview" className="pt-4">
                    <div className="max-w-[320px]">
                      <label htmlFor="purpose" className="mb-1 block text-sm font-medium">Purpose</label>
                      <Select id="purpose" placeholder="Choose purpose" options={[{ value: "sale", label: "For sale" }, { value: "rent_long", label: "For rent (long term)" }]} />
                    </div>
                  </TabsContent>
                  <TabsContent value="conversation" className="pt-4 text-sm text-muted">Conversation panel</TabsContent>
                  <TabsContent value="tasks" className="pt-4 text-sm text-muted">Tasks panel</TabsContent>
                </Tabs>
              </Card>
            </Section>

            <Section title="Stats, avatars, stepper, combobox, table">
              <Batch3Demo />
            </Section>

            <Section title="Overlays and toasts">
              <div className="flex flex-wrap gap-2">
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="secondary">Open dialog</Button>
                  </DialogTrigger>
                  <DialogContent title="Edit listing" description="Change the title shown to clients." footer={<Button>Save</Button>}>
                    <p>Dialog body content.</p>
                  </DialogContent>
                </Dialog>
                <Sheet>
                  <SheetTrigger asChild>
                    <Button variant="secondary">Open sheet</Button>
                  </SheetTrigger>
                  <SheetContent title="Viewing · 3 Dec 15:00" footer={<Button>Confirm</Button>}>
                    <p>Appointment details.</p>
                  </SheetContent>
                </Sheet>
                <Button variant="secondary" onClick={() => setConfirmOpen(true)}>Open confirmation</Button>
                <ToastDemo />
              </div>
              <ConfirmDialog
                open={confirmOpen}
                onOpenChange={setConfirmOpen}
                title="Delete this listing?"
                description="“3‑bed house, DHA Phase 6” will be removed for everyone. This can't be undone."
                confirmLabel="Delete listing"
                destructive
                onConfirm={() => new Promise((r) => setTimeout(r, 600))}
              />
            </Section>
          </div>
        </main>
      </ToastProvider>
    </TooltipProvider>
  );
}
