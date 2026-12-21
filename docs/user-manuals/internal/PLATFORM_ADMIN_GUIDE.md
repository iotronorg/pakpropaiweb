---
title: Platform admin guide
description: The RealTron admin console — what each platform role can do and the main procedures.
audience: Platform administrators
category: administration
order: 2
visibility: internal
updated: 2026-12-14
---

# Platform admin guide

> **Internal.** This guide is for RealTron staff. It is not published on the public documentation site. Operational runbooks (deploy, backups, incidents) are in the backend repository under `docs/runbooks/`.

## Platform roles

Every admin account has exactly one platform role. An admin account without a role can't open console sections. Give each person the narrowest role that fits.

| Console group | Super | Operations | AI | Compliance | Billing | Support |
|---|---|---|---|---|---|---|
| Overview, Notifications | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| **People**: Users, Organizations, Agents, Leads | ✔ | ✔ | — | Read | Read (organizations, leads) | Read |
| **Marketplace**: Listings, Verification, Documents, Fraud, Moderation | ✔ | ✔ | — | ✔ | — | — |
| **AI**: Overview, Traces, Prompts, Models & prices, Tools, Evals, Costs, Kill switches | ✔ | Kill switches, Costs | ✔ | — | Costs | — |
| **Compliance**: Screenings, Sanctions list, Privacy operations | ✔ | — | — | ✔ | — | — |
| **Billing** | ✔ | — | — | — | ✔ | — |
| **System**: Configuration and flags, SLA and circuits, Observability, Security events | ✔ | ✔ | — | — | — | — |
| **Audit**: Audit trail | ✔ | ✔ | — | ✔ | — | — |
| **Insights**: Analytics, Reports, Market trends, Audit benchmarks, Property audits | ✔ | ✔ | — | — | Analytics, Reports, Market trends | — |
| **Platform admins** (admin accounts and their roles) | ✔ | — | — | — | — | — |

Super, operations and compliance admins are also **global moderators** (see the [Moderator guide](MODERATOR_GUIDE.md)).

**Two-step verification is required** for every admin account.

## Signing in

Admins sign in on the normal sign-in page and land in the **admin console** (`/admin`). If you also belong to an organization, use **Switch workspace** to open it.

## Common procedures

### Approve an agent application (super, operations)

**People → Agents**: open the applicant, check the licence and details, then approve or reject (give a reason when rejecting; it is shown on the application).

### Suspend or reactivate an organization (super, operations)

**People → Organizations**: open the organization and use suspend or activate. Members of a suspended organization see a suspended page when they sign in.

### Review verification requests (super, operations, compliance)

**Marketplace → Verification** lists requests. **Documents** shows what was read from uploaded documents, field by field with confidence; confirm or correct values, link a document to a request, and pass or fail the request. A passed request can produce a trust certificate.

### Fraud (super, operations, compliance)

**Marketplace → Fraud** shows alerts and lets you run a fraud check from a review.

### Stop the AI quickly (super, operations, AI)

**AI → Kill switches** stops the assistant at once: **Everywhere**, in **One market** or for **One organization**. A reason is required and every stop and restart is recorded. **Restart** releases a stop; the assistant answers again from the next message unless another stop also covers it. Use it for harmful or wrong AI output (see the backend runbook `harmful-ai-output.md`).

### Privacy requests and erasure (super, compliance)

**Compliance → Privacy operations** shows data export and erasure requests. Erasure removes or redacts the person's data, including in audit records.

### Feature flags (super, operations)

**System → Configuration and flags**. Some modules are frozen for launch (deal lock, voice calls, syndication, portal scraping) and must stay off in production; the release check fails if one is on. Others need legal sign-off before they are switched on.

### Record a manual payment (super, billing)

**Billing**: find the organization's invoice, record the payment (with a review step) and add a note. The plan starts when the payment is recorded.

### Check the audit trail (super, operations, compliance)

**Audit → Audit trail** lists recorded actions and lets you verify the chain is intact. Redacted fields show as `[REDACTED]`.

### Manage admin accounts (super only)

**Platform admins**: create admin accounts and set or change their platform role. New admins get no role until you set one.

## Good practice

- Never open a customer's data without a reason linked to a ticket. Access is audited.
- Never share sign-in codes, tokens or exports outside approved channels.
- Prefer read-only lookups; only change customer data when the customer or a documented process asks for it.
