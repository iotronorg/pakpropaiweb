# Frontend Documentation Changelog

Records every change to the frontend specification set in `docs/frontend/`, and the decisions behind them. Newest first.

| Field | Meaning |
|---|---|
| Version | Version of the specification set |
| Decision IDs | `FE-ARCH-n`, `FE-CLIENT-n`, `OD-FE-n` (open decision), gap IDs `FBG-nnn` |

---

## v1.0 — 2026-12-01 — Initial frontend specification set

**Baselines:** frontend `pakpropaiweb` @ `dc17bb8` (last commit 2026-06-06); backend `pakpropai` @ `0dc22d9` (session 88, 2026-12-01; 3010 tests passing); PRD v1.0 (2026-11-21).

**What was inspected:** both repositories' structure; backend `config/urls.py` and every `apps/*/urls*.py`, ViewSet `@action`s, WebSocket routing, permissions (`apps/core/permissions.py`, module role groups in `apps/leads/*`, `apps/properties/lifecycle.py`, `apps/moderation/*`, `apps/organizations/membership.py`, `apps/security/permission_matrix.py`), user/membership/notification/lead/listing models and serializers, auth and MFA flows, WhatsApp client/router, AI tool registry, alert and notification link generation; backend product docs (PRD_MASTER, MVP_SCOPE) and development tracker (DEVELOPMENT_STATUS, DEVELOPMENT_TASKS); the frontend's routes, API client, proxy, store, i18n, tokens and tests.

**Documents created**

| Document | Summary |
|---|---|
| FRONTEND_MASTER_SPECIFICATION.md | Product scope, architecture summary, 18 roles → 5 workspaces, modules, dashboards, journeys J1–J9, AI UX rules, MVP and acceptance criteria |
| ROLE_AND_PERMISSION_MATRIX.md | Role layers, capability model mapped to backend rules, navigation per role, enforcement mismatches, tenant obligations |
| FRONTEND_SCREEN_INVENTORY.md | Route hierarchy and screens for all workspaces with priority and backend readiness |
| FRONTEND_API_INTEGRATION_MAP.md | Conventions and per‑domain endpoint mapping; frozen modules; PROPOSED contracts |
| FRONTEND_DESIGN_SYSTEM.md | Visual direction, tokens, typography (Latin/Arabic/Urdu), components, real estate components, interaction and responsive rules |
| WHATSAPP_CLIENT_EXPERIENCE_SPEC.md | Consumer journeys on WhatsApp with implementation status, link pages, web ↔ WhatsApp coordination |
| FRONTEND_ARCHITECTURE.md | Stack decisions, folder structure, guards, link resolver, permission system, auth/security, API pipeline, caching, realtime, i18n, performance budgets |
| FRONTEND_DEVELOPMENT_ROADMAP.md | Phases 0–8 with dependencies, estimates and acceptance criteria; MVP ≈ 22–30 weeks for 2 engineers |
| FRONTEND_BACKEND_GAP_ANALYSIS.md | FBG‑001…046 with classification, what can start now, what is blocked, backend delivery order |
| FRONTEND_QA_STRATEGY.md | Test layers, coverage, role/tenant/security/accessibility/realtime suites, release checklist |
| FRONTEND_DOCUMENTATION_CHANGELOG.md | This file |

**Decisions recorded**

| ID | Decision |
|---|---|
| FE‑ARCH‑1 | One Next.js app; workspaces WS‑PUB, WS‑AUTH, WS‑ACC, WS‑ORG, WS‑MOD, WS‑ADM; shared auth and design system |
| FE‑ARCH‑2 | Organization in the URL (`/w/[orgId]`) driving the `X-Organization-ID` header; personal mode `/w/me` |
| FE‑ARCH‑3 | Capability‑based rendering from a session bootstrap; no role names in components |
| FE‑ARCH‑4 | Typed client generated from the backend OpenAPI 3.1 schema |
| FE‑ARCH‑5 | Client‑side data for workspaces; Server Components for public link pages |
| FE‑ARCH‑6 | Radix + Tailwind owned component library (not Ant Design) |
| FE‑ARCH‑7 | Zustand for UI state only; no API data persisted in local storage |
| FE‑CLIENT‑1 | Consumers are WhatsApp‑first; no consumer dashboard; link pages only (including all paths the backend already emits) |
| — | `/agent` and `/organization` areas merge into WS‑ORG; frozen modules (Deal Lock, Voice, Marketplace) hidden behind flags |
| — | Brokers are not a distinct role; property manager and investor workspaces deferred / not created (master §4) |
| — | Listing v2 migration in the frontend must precede backend T‑1070g‑2 |

**Open decisions:** OD‑FE‑1 (solo agents: personal organization recommended), OD‑FE‑2 (no consumer web chat in MVP), OD‑FE‑3 (private seller web editing P2), OD‑FE‑4 (public SEO search P2/P3), OD‑FE‑5 (RealTron branding everywhere).

**Known limitations of this version**

- Some payload field names for request bodies (e.g. bulk assign, ownership transfer) are marked "verify in schema"; the generated client in Phase 0 settles them.
- Backend behaviour for a few report endpoints' scoping was not audited one by one (FBG‑009 covers the audit).
- Effort estimates assume the team in roadmap §1.
