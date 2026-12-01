# Frontend QA Strategy

| | |
|---|---|
| **Version** | 1.0 · 2026-12-01 |
| **Current state** | Jest + RTL (`src/__tests__/components.test.tsx`, `market-formatting.test.ts`); Playwright (`tests/agent-handover.spec.ts`, `rtl-layout.spec.ts`, `deal-lock.spec.ts`); no accessibility or visual tests; no API mocking layer |
| **Related** | [FRONTEND_ARCHITECTURE §3](FRONTEND_ARCHITECTURE.md#3-technology-stack) · [FRONTEND_DEVELOPMENT_ROADMAP](FRONTEND_DEVELOPMENT_ROADMAP.md) · backend `docs/development/TESTING_STATUS.md` |

---

## 1. Principles

1. **Test by risk.** Security, tenancy, permissions, money/units, and anything that sends a message to a client are tested hardest.
2. **The backend is the authority.** Frontend tests verify the UI reflects backend rules; they do not re‑implement authorization. Role tests run against staging with real backend enforcement.
3. **Contract first.** API mocks are generated from the same OpenAPI schema as the client, so mocks cannot drift from the backend.
4. **Every bug gets a test** at the lowest level that reproduces it.

## 2. Test layers

| Layer | Tool | Scope | Runs |
|---|---|---|---|
| Static | TypeScript strict, ESLint (incl. custom rules), Prettier | Types, forbidden patterns (palette classes, hex, physical direction utilities, listing v1 fields, `dangerouslySetInnerHTML`, raw `fetch` to the API) | Pre‑commit, CI |
| Unit | Jest | Formatters (money, area, dates/time zones, phone), capability computation, pagination adapters, error normalisation, query‑key builders, Zod schemas | CI |
| Component | Jest + RTL + `jest-axe` + MSW | UI primitives, domain components (PropertyCard, PriceTag, ConversationView, TakeControlBar, AvailabilityEditor…), all states (loading/empty/error/forbidden) | CI |
| Integration | Jest + MSW (OpenAPI‑generated handlers) | Feature flows inside one page: listing wizard, lead detail tabs, inbox send, routing form, MFA setup | CI |
| End‑to‑end | Playwright | Journeys across pages against **staging** (seeded) — role suites, link pages, WhatsApp coordination | Nightly + pre‑release; smoke subset on every deploy |
| Visual regression | Playwright screenshots (per locale/direction) | Design‑system components and key screens in en/ar at 375/1440 | CI on UI changes |
| Accessibility | axe (component + E2E), manual screen reader passes | WCAG 2.2 AA | CI + per release |
| Performance | Lighthouse CI, Next.js bundle analyzer, Web Vitals (Sentry) | Budgets in FRONTEND_ARCHITECTURE §11 | CI on PR (bundle), nightly (Lighthouse), production RUM |
| Security | Dependency audit, CSP check, ZAP baseline against staging, manual review | — | CI (audit), per release (ZAP/manual) |

## 3. Coverage expectations

| Area | Target | Notes |
|---|---|---|
| `lib/permissions`, `lib/api`, `lib/format` | ≥ 95 % lines, 100 % of capability rows | Highest risk |
| Feature hooks (data, invalidation) | ≥ 85 % | — |
| UI primitives | ≥ 90 % + axe on every variant | — |
| Feature components | ≥ 70 % + all four states tested | — |
| E2E journeys | 100 % of master §7 journeys (J1–J9) and every backend‑emitted link path | — |
| Role suite | Every role × every workspace entry point | 18 roles (master §4) |

Coverage is a floor, not a goal; reviewers check that tests assert behaviour, not implementation.

## 4. Key test suites

### 4.1 Role‑based access (E2E against staging)

Seed one user per role per market (`seed_staging --market all` plus a frontend seed script that creates memberships and moderator rows through the API or Django admin).

For each role:
- Lands on the right destination after login (master J1).
- Sidebar shows exactly the items in ROLE_AND_PERMISSION_MATRIX §5.
- Direct navigation to a hidden route shows the no‑access state (not a crash, not data).
- Representative allowed action succeeds; representative forbidden action is not offered.
- Cross‑tenant: replace `orgId` in the URL with another org's ID → no‑access, and the network log shows only the refused request.

**Drift check:** a nightly job exports the backend permission matrix (`manage.py permission_matrix`) and compares the audiences of endpoints used by each screen with the capability table; differences open a ticket.

### 4.2 API integration

- Generated MSW handlers from the OpenAPI schema; fixtures per domain with realistic data for PK and AE (currency, units, Arabic names).
- Error contract tests: each feature handles `error_info` 400 (field mapping), 401 (refresh), 403 (`feature_disabled` vs permission), 404, 409 (domain conflict copy), 422 (`location.ambiguous` candidates), 429 (retry), 5xx (`request_id` shown).
- Idempotency: double‑submit on lead create, appointment create, checkout sends the same `Idempotency-Key`.
- Pagination: page‑number, limit/offset and cursor adapters with boundary cases.

### 4.3 Forms and validation

For each form: required fields, format errors (E.164 phone, money, dates), server field errors mapped to inputs, unsaved‑changes guard, keyboard‑only completion, RTL layout, error summary for > 3 errors.

Special cases: listing wizard market attributes (schema‑driven) for PK and AE; licence formats for AE; availability overlaps; MFA code entry (paste, auto‑submit).

### 4.4 Realtime

- WebSocket mock server: connect, auth failure (close 4001), reconnect with backoff, heartbeat, event routing to queries, tab hidden/visible.
- Polling fallback: intervals pause when hidden; no duplicate messages when realtime and polling overlap.
- Copilot stream: open only when panel visible; handles out‑of‑order updates.

### 4.5 WhatsApp ↔ web integration (staging, Meta test numbers)

The eight scenarios in WHATSAPP_CLIENT_EXPERIENCE_SPEC §8, automated where Meta test tooling allows (send via Cloud API test number, assert UI via Playwright), otherwise as a scripted manual checklist per release.

### 4.6 Error and degraded states

Each data screen is tested with: slow network (skeletons, no layout shift), API down (error state + retry), partial failure (one dashboard widget fails, others render), AI unavailable (workflow continues), feature flag off (entry hidden), offline (banner; mutations disabled).

### 4.7 Security tests

| Check | Method |
|---|---|
| No tokens in JS‑accessible storage or URLs (incl. WebSocket URLs) | E2E inspects `document.cookie`, localStorage, sessionStorage, WS URL |
| CSRF header on every mutation | Integration test on the Axios pipeline |
| `X-Organization-ID` always equals route org | Unit + E2E network assertions |
| XSS via message bodies, listing descriptions, names, attachment filenames | Component tests with payload corpus; ZAP baseline |
| External links safe (`noopener noreferrer`) | Lint + component test |
| Sensitive fields masked (CNIC/NTN, withheld contacts) | Component + E2E |
| Logout clears caches | E2E: after logout, back button shows no data |
| CSP violations | Report‑only in staging, enforced in production; zero violations on E2E runs |
| Dependencies | `npm audit --audit-level=high` blocks CI |

## 5. Accessibility

**Target:** WCAG 2.2 Level AA for WS‑ORG, WS‑MOD, WS‑ADM, WS‑ACC and WS‑PUB.

| Requirement | Validation |
|---|---|
| Keyboard access to every action; visible focus; logical order; no traps (except modal focus trap with Esc) | Keyboard‑only Playwright runs for J3, J4, J5, J8; manual check per release |
| Focus management on route change (focus page `h1`), dialog open/close (return focus), toast (no focus steal) | Component tests |
| Semantic structure: landmarks, one `h1`, headings in order, lists, tables with headers | axe + review |
| Forms: labels, `aria-describedby` for help/errors, `aria-invalid`, error summary | Component tests |
| Contrast ≥ 4.5:1 text, ≥ 3:1 UI; theme editor blocks failing brand colours | Token tests + axe |
| Status not by colour alone (badges have text) | Review checklist |
| Drag and drop alternatives (keyboard move, "Move to…" menu) | E2E |
| Charts have a data table alternative | Component tests |
| Live regions for new messages and toasts (`polite`; errors `assertive`) | Screen reader pass |
| Reduced motion respected | E2E with `prefers-reduced-motion` |
| Touch targets ≥ 44 px on touch | Mobile E2E layout assertions |
| RTL: reading order, mirrored icons, logical properties | RTL Playwright suite (existing `rtl-layout.spec.ts` expanded) |
| Language attributes (`lang`, `dir`) per locale | E2E |

Manual screen‑reader passes each release: VoiceOver (Safari, macOS + iOS) and NVDA (Firefox/Chrome, Windows) on login, inbox conversation, listing wizard, calendar, moderation review, a link page.

## 6. Responsive and browser matrix

| Viewport | Devices | Must pass |
|---|---|---|
| 375 × 812 | iPhone (Safari), Android (Chrome) | Link pages, login, home, inbox, lead detail, calendar agenda, tasks, listing photo upload |
| 768 × 1024 | iPad (Safari) | All WS‑ORG MVP screens |
| 1280 × 800, 1440 × 900 | Chrome, Edge, Firefox, Safari (latest 2 versions) | All screens |
| 1920 × 1080 | Chrome | Admin tables, inbox three‑pane |

Not supported: Internet Explorer; browsers older than 2 major versions (show an upgrade notice).

## 7. Release process

1. PR: static checks, unit/component/integration tests, bundle size check, visual diff (if UI), generated‑client drift check.
2. Merge to `development`: deploy to staging; E2E smoke (login per workspace, one journey each); Lighthouse on link pages.
3. Nightly on staging: full E2E (role suite, journeys, link pages, RTL, mobile), axe sweep, ZAP baseline, permission drift check.
4. Release candidate: manual exploratory session (60 min per workspace), screen‑reader passes, WhatsApp ↔ web checklist on Meta test numbers, translation review for changed strings.
5. Production: deploy with Sentry release; monitor error rate and Web Vitals for 24 h; rollback plan = previous image.

## 8. Release checklist (MVP and every major release)

- [ ] All master §14 acceptance criteria pass
- [ ] Role suite green for all 18 roles; cross‑tenant tests green
- [ ] Every backend‑emitted link path resolves (master §6)
- [ ] No listing v1 fields in the bundle (grep `area_marla|area_sqm|area_unit|property_type` in build output = 0)
- [ ] Frozen modules unreachable with flags off
- [ ] axe: zero serious/critical on MVP screens; manual screen‑reader passes done
- [ ] Performance budgets met (Lighthouse CI, bundle analyzer)
- [ ] en/ur/ar strings complete (missing‑key check); native review for changed Arabic/Urdu copy
- [ ] CSP enforced with zero violations in E2E; cookies `Secure`, same‑site domains, `/ws/` proxy rule live
- [ ] Sentry release created; PII scrubbing verified on a test event
- [ ] `NEXT_PUBLIC_APP_URL` equals backend `FRONTEND_URL`; CORS allows credentials only for the app origin
- [ ] Changelog updated (FRONTEND_DOCUMENTATION_CHANGELOG + release notes)
- [ ] Rollback tested on staging

## 9. Defect severity

| Severity | Definition | Release rule |
|---|---|---|
| S1 | Security/tenant leak, data loss, wrong money/units shown as fact, message sent without user action, login broken | Blocks release; hotfix |
| S2 | Core journey blocked for a role; accessibility blocker on a critical journey | Blocks release |
| S3 | Workaround exists; visual defects affecting comprehension | Fix in next sprint |
| S4 | Cosmetic | Backlog |
