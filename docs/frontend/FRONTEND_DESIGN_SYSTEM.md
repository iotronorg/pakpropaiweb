# Frontend Design System

| | |
|---|---|
| **Version** | 1.0 · 2026-12-01 |
| **Applies to** | All web workspaces (WS‑ORG, WS‑MOD, WS‑ADM, WS‑ACC) and client link pages (WS‑PUB). The marketing landing page may use a richer art direction but must use the same tokens |
| **Current state** | `src/app/globals.css` defines a blue‑indigo token set (`--primary #2563EB`, `--secondary #4F46E5`), Geist font, gradient text utility. Components are hand‑built per page; no component library |
| **Related** | [FRONTEND_ARCHITECTURE §9](FRONTEND_ARCHITECTURE.md#9-component-architecture) · [FRONTEND_QA_STRATEGY §5](FRONTEND_QA_STRATEGY.md#5-accessibility) |

---

## 1. Design direction

**"Quiet confidence."** RealTron is a trust product for a high‑value purchase. The interface should feel like a well‑run private bank's software: calm surfaces, precise typography, strong hierarchy, colour used for meaning rather than decoration. AI is present as a capable colleague, marked clearly, never theatrical.

| Do | Don't |
|---|---|
| One accent colour for actions; neutrals carry the layout | Gradients on buttons, cards or text in the workspace (remove `.gradient-text` outside the landing page) |
| Dense, aligned tables with tabular numerals | Card grids for data that is really a table |
| Hairline borders and whitespace to separate | Heavy shadows, glassmorphism, coloured card backgrounds |
| Status shown with a dot + label | Colour alone to convey status |
| Photography of real listings as the visual richness | Decorative illustrations in the workspace |
| Motion only to explain change (panel opens, item moves, row added or removed, number changed, save worked) | Animated counters, parallax, confetti, page transitions in the workspace |
| AI marked with a small violet chip and outline | Sparkles everywhere, chat bubbles on every screen |

**Brand name in UI:** RealTron (owner decision 2026‑11‑23). White‑label orgs can override logo and primary colour through `organizations/me/theme/`; the theme override changes **only** `--brand-*` tokens and must pass contrast checks (§2.6).

## 2. Colour

### 2.1 Primitive palette

| Scale | 25 | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **Cobalt** (brand) | #F5F7FF | #EDF1FF | #DCE3FF | #BAC8FF | #8FA3FA | #6179F0 | #3F57E3 | **#2E44C8** | #2536A3 | #1D2B7E | #141E57 |
| **Slate** (neutral) | #FAFBFC | #F4F6F8 | #EAEDF1 | #D9DEE5 | #BCC4CF | #8D97A5 | #636D7C | #48515E | #343B45 | #20252C | #12161B |
| **Green** (success) | #F2FBF7 | #E3F6EE | #C3EBD9 | #8FD8B9 | #52BF92 | #22A372 | #12805C | #0E6A4C | #0B553D | #08402E | #052B1F |
| **Amber** (warning) | #FFFBF2 | #FEF4DF | #FCE6B8 | #F9CF7E | #F2B343 | #E09A1B | #B45309 | #934407 | #733505 | #542704 | #3A1B03 |
| **Red** (danger) | #FFF6F5 | #FDECEA | #FAD3CF | #F4A9A1 | #EB766A | #DD4A3C | #C62828 | #A51F1F | #841919 | #631313 | #430D0D |
| **Sky** (info) | #F3FAFE | #E3F3FC | #C2E5F8 | #8CCDF1 | #4FB0E6 | #1F92D3 | #0369A1 | #035783 | #034566 | #02344D | #022335 |
| **Violet** (AI only) | #F8F6FF | #F0ECFF | #E0D8FF | #C3B3FF | #A088FF | #8466FF | #6D4AFF | #5A36E6 | #4829BD | #371F91 | #261566 |
| **Brass** (sponsored/featured label only) | #FCF8F1 | #F7EEDD | #EEDCBA | #E0C189 | #CFA358 | #B7832F | #966A24 | #77541D | #5A3F16 | #3E2B0F | #261A09 |

### 2.2 Semantic tokens (light mode)

| Token | Value | Use |
|---|---|---|
| `--bg-canvas` | slate‑50 | App background behind content |
| `--bg-surface` | #FFFFFF | Cards, tables, panels, dialogs |
| `--bg-subtle` | slate‑25 | Table header, inset areas, hover rows |
| `--bg-muted` | slate‑100 | Disabled fills, skeletons |
| `--bg-inverse` | slate‑900 | Tooltips, toasts |
| `--fg-default` | slate‑900 | Primary text |
| `--fg-muted` | slate‑600 | Secondary text, labels (≥ 4.5:1 on white) |
| `--fg-subtle` | slate‑500 | Placeholders, meta (≥ 4.5:1 on white for 14 px+) |
| `--fg-on-brand` | #FFFFFF | Text on brand fill |
| `--border-default` | slate‑200 | Hairlines, inputs |
| `--border-strong` | slate‑300 | Input hover, dividers in dense tables |
| `--border-focus` | cobalt‑500 | Focus ring colour |
| `--brand-solid` | cobalt‑600 | Primary buttons, active nav, links |
| `--brand-solid-hover` | cobalt‑700 | — |
| `--brand-subtle` | cobalt‑50 | Selected rows, active nav background |
| `--brand-fg` | cobalt‑700 | Link text, brand text on subtle |
| `--success-*`, `--warning-*`, `--danger-*`, `--info-*` | `solid` 600 · `subtle` 50 · `fg` 700 · `border` 200 | Status |
| `--ai-solid` / `--ai-subtle` / `--ai-fg` / `--ai-border` | violet‑600 / violet‑50 / violet‑700 / violet‑200 | AI chips, AI panel outline — nothing else |
| `--sponsored-fg` / `--sponsored-subtle` | brass‑700 / brass‑50 | "Sponsored" / "Featured" labels only |

### 2.3 Status colour mapping (fixed across the product)

| Domain | Value → colour |
|---|---|
| Listing status | draft → slate · pending_review → amber · published → green · under_offer → sky · sold / let → cobalt · expired → slate (outlined) · archived → slate (muted) · suspended → red |
| Lead status (AI qualification) | new → sky · warm → amber · qualified → green · cold → slate · blocked_malicious → red |
| Routing state | ai_queue → violet · org_queue → amber ("Unassigned") · agent_assigned → green · closed → slate |
| Appointment | scheduled → amber · confirmed → green · completed → cobalt · cancelled → slate · no_show → red · rescheduled → sky |
| Offer | open → sky · countered → amber · accepted → green · rejected → red · expired/withdrawn → slate |
| Verification | verified → green (with shield icon) · pending → amber · unverified → slate · disputed → red |
| Lead score | 0–39 slate · 40–69 amber · 70–100 green (matches backend "hot" ≥ 70) |

### 2.4 Conversation colours

| Sender | Bubble | Alignment |
|---|---|---|
| Client | `--bg-surface` with `--border-default` | Start |
| AI assistant | `--ai-subtle` with `--ai-border`, "AI" chip in the meta line | End |
| Agent (human) | `--brand-subtle` with cobalt‑200 border, agent name in meta | End |
| System (hand‑off, control changed, window closed) | Centred caption, `--fg-muted`, no bubble | Centre |

WhatsApp green is **not** used for bubbles; it appears only in the WhatsApp channel icon.

### 2.5 Dark mode

Deferred to P2. Tokens are defined semantically so dark mode is a token swap (`[data-theme="dark"]`). No component may use primitive colours directly (lint rule: no hex or Tailwind palette classes outside `tokens.css`).

### 2.6 Contrast rules

- Body text ≥ 4.5:1; large text (≥ 18 px or 14 px bold) and UI component boundaries ≥ 3:1 (WCAG 2.2 AA).
- White‑label `--brand-solid` must reach 4.5:1 against white for button text; the theme editor (SCR‑ORG‑101) blocks saving a colour that fails and suggests the nearest passing shade.

## 3. Typography

| Script | Family | Fallback | Notes |
|---|---|---|---|
| Latin | **Inter** (variable, `opsz`) | system‑ui | Replaces Geist for better tabular figures and wider weight range. Load via `next/font` |
| Arabic | **IBM Plex Sans Arabic** | Noto Sans Arabic, system | Arabic UI |
| Urdu | **Noto Naskh Arabic** for UI | Noto Sans Arabic | Nastaliq is too tall for dense UI; offer Nastaliq only in long‑form marketing copy |
| Numbers | Inter with `font-variant-numeric: tabular-nums` | — | All tables, prices, KPIs, timers |

**Scale** (rem at 16 px root; workspace base size is 14 px):

| Token | Size / line height | Weight | Use |
|---|---|---|---|
| `display` | 30 / 38 | 600 | Link page hero (listing price/title) |
| `h1` | 24 / 32 | 600 | Page title |
| `h2` | 20 / 28 | 600 | Section title |
| `h3` | 16 / 24 | 600 | Card title, drawer title |
| `body-lg` | 16 / 24 | 400 | Link pages body, conversation text |
| `body` | 14 / 20 | 400 | Workspace default |
| `body-strong` | 14 / 20 | 500 | Table primary column, labels |
| `caption` | 12 / 16 | 400/500 | Meta, helper text, badges |
| `overline` | 11 / 16, +0.04em, uppercase | 600 | Sidebar group labels (Latin only; Arabic/Urdu use `caption` 600 without uppercase) |

Rules: one `h1` per page; page title left‑aligned with actions on the end side; never centre body text in the workspace; maximum line length 72 ch for prose.

## 4. Spacing, layout, shape, elevation

- **Spacing scale (4 px base):** 0, 2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64. Components use 4/8/12/16; page sections 24/32.
- **Layout grid:** 12 columns, 24 px gutters (desktop), 16 px (tablet), 16 px margins (mobile). Content max width 1440 px for workspace pages; 720 px for forms and link pages; tables may go full width.
- **App shell:** sidebar 248 px (expanded) / 64 px (collapsed); header 56 px; page padding 24 px (desktop) / 16 px (mobile).
- **Radii:** `xs 4` (badges) · `sm 6` (buttons, inputs) · `md 10` (cards, menus) · `lg 14` (dialogs, drawers) · `full` (avatars, pills).
- **Borders:** 1 px `--border-default`. Focus ring: 2 px `--border-focus` + 2 px offset (never removed).
- **Elevation:** `e0` none (default; surfaces separated by borders) · `e1` `0 1px 2px rgba(18,22,27,.06)` (cards on canvas, sticky headers) · `e2` `0 8px 24px rgba(18,22,27,.12)` (menus, popovers, drawers, dialogs). No other shadows.
- **Density:** tables support `comfortable` (row 48 px) and `compact` (row 36 px); preference stored per user.

## 5. Iconography

- **Lucide** (already a dependency, `lucide-react`), 1.5 px stroke, sizes 16 (inline, tables), 20 (buttons, nav), 24 (empty states).
- Icons accompany labels; icon‑only buttons need `aria-label` and a tooltip.
- RTL: mirror directional icons (arrows, chevrons, send) with `rtl:-scale-x-100`; never mirror logos, media controls, checkmarks, or clocks.
- Fixed domain icons: Bed (bedrooms), Bath (bathrooms), Ruler (size), Car (parking), MapPin (location), ShieldCheck (verified), Bot (AI), MessageCircle (WhatsApp channel — paired with the official WhatsApp glyph only where the brand guidelines allow), CalendarClock (viewing), Flag (report).

## 6. Core components

Built as an internal library (`src/components/ui/`) on **Radix UI primitives + Tailwind** (shadcn/ui pattern: copied, owned source; not a runtime dependency on a styled kit). Rationale in FRONTEND_ARCHITECTURE §3.

| Component | Variants / sizes | States | Notes |
|---|---|---|---|
| **Button** | primary, secondary (outline), ghost, danger, link · sm 32 / md 36 / lg 44 | hover, active, focus, disabled, loading (spinner replaces icon, width fixed) | One primary per view region. Destructive actions use `danger` only inside confirmation dialogs |
| **IconButton** | ghost, outline · 32/36/44 | same | `aria-label` required |
| **Input / Textarea** | md 36 / lg 44 | default, hover, focus, invalid (red border + message), disabled, read‑only | Label above; helper text below; error replaces helper; `aria-describedby` wiring |
| **PhoneInput** | — | — | Country select (default = org market), E.164 output, formatted display |
| **MoneyInput** | — | — | Currency adornment from listing/market; locale grouping (lakh/crore for PK display); stores major units |
| **AreaInput** | — | — | Value + unit select from market `area_units` |
| **Select / Combobox** | single, multi, async (search) | open, empty, loading | Radix Select for short lists; Combobox (cmdk) for locations, agents, leads |
| **DatePicker / DateRangePicker** | — | — | Locale‑aware, week start per locale, time zone label |
| **Checkbox / Radio / Switch** | — | — | 44 px touch target on mobile via padding |
| **Dialog** | sm 400 / md 560 / lg 720 | — | Focus trap, `Esc` closes, return focus; used for confirmations and short forms |
| **Drawer (Sheet)** | end side 480 / 640; bottom sheet on mobile | — | Detail views over lists (appointment, task, member) |
| **Popover / DropdownMenu / Tooltip** | — | — | Keyboard navigable; tooltips never hold essential info |
| **Tabs** | line (page level), segmented (in‑card) | — | Sync with `?tab=` |
| **Table (DataTable)** | comfortable/compact | loading rows, empty, error, selected, sortable headers | TanStack Table; sticky header; column visibility; row selection with bulk bar; mobile → card list |
| **Pagination / LoadMore** | page‑number or cursor | — | Matches API style |
| **Badge** | neutral, brand, success, warning, danger, info, ai, sponsored · dot or solid | — | Status badges = dot + label |
| **Alert (inline)** | info, success, warning, danger | dismissible optional | For page‑level conditions (WhatsApp disconnected, sandbox mode) |
| **Toast** | success, error, info, with action (Undo) | auto‑dismiss 5 s (errors persist until closed) | Bottom‑end (bottom‑start in RTL); max 3 stacked; `aria-live="polite"` (errors `assertive`) |
| **Card** | plain, interactive | hover (interactive only) | Use for grouped content, not for every number |
| **StatTile** | — | loading | Value (tabular), label, delta vs comparison period with arrow + sr text |
| **Avatar** | 24/32/40 | image, initials fallback | — |
| **EmptyState** | — | — | Icon, one sentence, one primary action; no illustrations |
| **Skeleton** | text, row, card, media | — | Matches final layout dimensions to avoid shift |
| **ErrorState** | inline, page | — | Plain message, retry, `request_id` reference |
| **Stepper** | horizontal (desktop), vertical (mobile) | complete, current, upcoming, error | Listing wizard, onboarding |
| **Charts** | line, bar, stacked bar, funnel, box/strip (price context), sparkline | loading, empty ("Not enough data"), error | Lazy‑loaded library; colour from tokens; every chart has a data table toggle for accessibility |
| **Map** | static preview, interactive | loading, error (show address text) | Google Maps JS (owner decision); approximate locations as a 1 km circle, never a pin |
| **CommandMenu** (P2) | — | — | `⌘K` global search when FBG‑020 lands |

## 7. Real estate and CRM components

| Component | Content | Behaviour | Data source |
|---|---|---|---|
| **PropertyCard** | Primary photo (4:3), status badge, price (`PriceTag`), title (2 lines), location, facts row (beds, baths, size), verified badge, match score (optional), "Also listed ×n" (search) | Click → detail; keyboard focusable; image lazy | `properties/` item, `search/` hit |
| **PriceTag** | Amount in listing currency with market formatting; period suffix ("/month", "/year"); "Price on request"; "Negotiable"; optional `≈ USD 12,400 (approx.)` line | Never converts silently; FX only if API provides it | `price`, `currency`, `price_type`, `price_on_request`, `price_negotiable`, `price_text` (AE) |
| **ListingStatusBadge** | Status from §2.3 | Tooltip with `status_changed_at` | `status` |
| **AttributeList** | Core facts + market attributes (label from schema, unit) | Unknown values show "Not specified by the lister" (matches AI grounding rule) | listing + market schema (FBG‑004) |
| **ListingGallery** | Grid (1 large + 4) → lightbox with keyboard arrows, alt text, counter | Swipe on mobile; thumbnails from backend `thumbnail` | `images[]` |
| **MediaUploader** | Drop zone, per‑file progress, duplicate warning, reorder (dnd‑kit with keyboard), caption + alt text | Rejects type/size before upload; shows server errors per file | `upload-images/`, `reorder/` |
| **LocationPicker** | Combobox over location hierarchy + map pin + precision (exact/approximate) | Private‑seller privacy notice | `locations/`, Google Maps |
| **MatchScore** | 0–100 ring + top 3 reasons + main trade‑off | Reasons are text from API, not invented | `match_score`, `reasons`, `tradeoffs` |
| **ProvenanceTag** | Small label next to a figure: "Asking prices on RealTron", "Third‑party estimate (source)", "Admin benchmark (date)", "AI commentary" | Tooltip explains source | `provenance` fields |
| **PriceHistoryChart** | Step line of price changes | Shows currency changes as annotations | `price-history/` |
| **PriceContextPanel** | Strip/box plot of comparables' price per m², subject marker and percentile, N, spread, data age, confidence with reasons, disclaimer verbatim | Hidden with explanation when N below threshold | `price-context/` |
| **ComparisonTable** | 2–4 columns, sticky first column, difference highlighting, running‑cost estimates labelled "Estimate", narrative below with cell citations as superscript links | Cells cited by the narrative highlight on hover | `compare/`, `compare/narrative/` |
| **InvestmentPanel** | Assumption inputs with source chips (user / platform median (N) / market default), results with formula disclosure, commentary block labelled | Recalculate on change (debounced) | `investment/calculate/` |
| **LeadScoreGauge** + **ScoreFactorBars** | Score with colour band; factor contributions | Existing components restyled | `intent_score`, `score_factors` |
| **LeadCard** (pipeline) | Name (or "Contact withheld"), score, intent, agent avatar, days in stage, next task | Draggable (dnd‑kit, keyboard: space to lift, arrows, space to drop) | `pipeline/board/` |
| **ConversationView** | Virtualized message list, day separators, sender styling (§2.4), media (images, documents, voice transcript label "Transcribed voice note"), system events | Auto‑scroll only when at bottom; "New messages" pill otherwise | `leads/{id}/messages/`, WS |
| **TakeControlBar** | Who controls (AI / you / colleague), take/release, 24 h window timer | Taking control asks no confirmation; releasing returns to AI with a toast | `take-control/`, FBG‑016 |
| **Composer** | Textarea, suggested replies chips, template picker when window closed, attach (P2), send | `Enter` sends, `Shift+Enter` newline; disabled with reason when not controlling | `send-message/`, `suggest-replies/`, FBG‑017 |
| **ViewingCard** | Time (agent TZ; client TZ on hover), listing thumb, lead, status, actions | — | `leads/appointments/` |
| **AvailabilityEditor** | 7‑day grid with time ranges, copy to all days, exceptions list | Validates overlaps; shows time zone | `availability/` |
| **TaskRow** | Checkbox, title, lead link, due (relative + absolute), assignee | Overdue in red text + icon | `leads/tasks/` |
| **OfferTimeline** | Offer chain (party, amount, basis, conditions, status) | — | `leads/offers/` |
| **AIChip / AIPanel** | Violet chip "AI"; panel with violet outline, header "AI assistant", actions Regenerate / Use / Dismiss | Panel shows loading steps; errors per §8 of master spec | AI endpoints |
| **ModerationFlag** | Flag code → human label + evidence link (e.g., reused image pair) | — | moderation item |

## 8. Interaction standards

| Topic | Standard |
|---|---|
| Hover | Background shift to `--bg-subtle` (rows, menu items) or `-hover` token (buttons). No movement, no shadow growth |
| Links between records (UX‑AUD‑106) | A name that opens a **different** record from inside a row's meta line or a details panel (task → lead, offer → lead or listing, viewing → client) is a link in `text-brand-fg`, medium weight, underline on hover. The name that opens the row itself (a list's first cell) stays in the text colour |
| Focus | Visible 2 px ring on every focusable element; `:focus-visible` only; never `outline: none` without replacement |
| Active / selected | `--brand-subtle` background + `--brand-fg` text; nav active item has a 2 px start‑side indicator |
| Keyboard | All actions reachable by keyboard; shortcuts (P2) shown in tooltips: `g i` inbox, `g l` leads, `/` search, `c` compose in inbox, `a`/`r`/`n` in moderation; shortcuts disabled while typing |
| Form validation | Zod schema shared with the API types. Validate on blur, re‑validate on change after first error, server errors mapped from `error_info.fields`, summary at top for > 3 errors with links to fields |
| Inline editing | Allowed for single fields in detail headers (lead stage, assignee, task due). Save on select/enter; `Esc` cancels; show saving spinner then a check |
| Saving | Explicit Save for forms; autosave only for listing drafts (every 10 s after change, "Saved 12:04" indicator) |
| Optimistic updates | Allowed for reversible, low‑risk actions: mark notification read, complete task, move pipeline card, reorder images. Roll back with an error toast on failure |
| Confirmation | Required for destructive or external effects: delete listing, remove member, transfer ownership (typed org name), engage kill switch (reason), send campaign, bulk reject. Dialog names the object and consequence |
| Undo | 5‑second Undo toast for: archive listing, complete task, release control, remove from shortlist. Implemented by delaying the request or calling the inverse endpoint |
| Loading | Skeletons for first load; inline spinners for actions; progress steps for AI and reports > 2 s; never block the whole page after first paint |
| Empty states | Say what this is and the next step ("No viewings this week. Set your availability so clients can book." → Set availability) |
| Notifications | Bell shows unread count (99+); toast for realtime events relevant to the current user only; no sound by default (setting P2) |
| Transitions | 150 ms ease‑out for hover/press; 200 ms for drawers/dialogs (slide + fade); pipeline card moves animate position (200 ms). `prefers-reduced-motion: reduce` → no transforms, opacity only |
| Change motion (UX‑AUD‑009, owner 2026‑12‑17, option A) | Content arriving after a skeleton fades in (`animate-ds-content-in`, 200 ms, 4 px rise). Rows added or removed (at most 3 at once, never a new page or filter, never from or to the empty state) fade in with a brief highlight (`animate-ds-row-in`) or fade out where they were (`animate-ds-row-out`, 200 ms, hidden from assistive technology): `useListPresence` / `PresentRows` (`src/lib/motion.ts`, `components/ui/Presence.tsx`), built into `DataTable`. A number that changes after loading is highlighted for a moment (`animate-ds-flash`, 1.2 s; `useChangeCount`), never counted up. `Button done` shows a check in the icon's place for 1.6 s after a save that worked; the toast or status text still announces it. A form rebuilt when its data reloads after the save (keyed by `dataUpdatedAt` or the saved values) creates the save mutation in the parent that stays and passes `useJustDone(save.isSuccess)` to the rebuilt form's `Button justDone`, so the check outlasts the rebuild |
| Public pages (option C) | Landing and public listing pages may be livelier, CSS only (`globals.css`): sections reveal on scroll, the hero example plays once in order, cards that lead somewhere lift 2 px under the pointer, a chosen photo fades in. Landing redesign 2 (UX‑LND‑003): the product tour replays a short scene when a view is chosen (`.tour-from`/`.tour-to`/`.tour-ring`), the How it works line fills as it scrolls (`.landing-line`); every scene's resting state is its end state. Content is in the HTML and visible without motion; nothing moves for reduced motion or in print; the first photo never fades (it is the largest paint) |
| Animation library | `framer-motion` (existing) limited to drawers, dialogs, list reordering; no page transitions. Change motion and public motion are CSS, no new dependency |

## 9. Responsive and multi‑device rules

| Breakpoint | Width | Shell | Tables | Detail views |
|---|---|---|---|---|
| `xs` | < 640 | Top bar + bottom nav (Home, Inbox, Leads, Calendar, More); sidebar as drawer | Card list with 3 key fields + status; filters in a bottom sheet | Full screen; tabs become a horizontal scroll strip |
| `sm` | 640–767 | Same as xs | Card list | Full screen |
| `md` | 768–1023 | Collapsed icon sidebar (64 px) | Table with priority columns; others in row expansion | Drawers become full‑height sheets |
| `lg` | 1024–1279 | Expanded sidebar, collapsible | Full table | Drawer 480 px |
| `xl`+ | ≥ 1280 | Expanded sidebar | Full table, optional side preview pane | Inbox three‑pane (list · conversation · context) |

Module‑specific rules:

- **Inbox:** ≥ xl three panes; lg two panes (context panel as drawer); < md single pane with back navigation; composer sticks above the keyboard (`env(safe-area-inset-bottom)`).
- **Calendar:** < md agenda list only; md+ adds day and week views; week view scrolls horizontally on md. *(Built 2026‑12‑19, UX‑AUD‑113: tabs Upcoming, Past, **Week**. The week is seven columns from `xl` (1280 px); below `xl` the seven days are stacked, not scrolled sideways (at 1024 px with the sidebar open a column is ~85 px). No hour grid: a few viewings a day read better as a list per day. Staff with `calendar.view_all` get an agent filter on every tab.)*
- **Pipeline:** < md shows one stage at a time with a stage selector and "Move to…" action instead of drag. *(Built 2026‑12‑19, UX‑AUD‑114: wrapping stage buttons with counts, `aria-pressed`; drag handles hidden below md.)*
- **Listing wizard:** < md one field group per screen with sticky Next/Back; photo upload uses the device camera (`capture` attribute) as an option.
- **Charts:** < md show the KPI number and a sparkline; full chart behind "View chart".
- **Dialogs:** < md become bottom sheets (max 90 vh).
- **Touch targets:** ≥ 44 × 44 px on touch devices; spacing ≥ 8 px between targets. A 16 px tick box sits in a padded `label` (32 px, `pointer-coarse:` 44 px) pulled back by a negative margin (UX‑AUD‑107).
- **Link pages (WS‑PUB):** mobile‑first; single column; sticky bottom action ("Ask on WhatsApp", "Confirm") within thumb reach.

## 10. Content and microcopy

- Sentence case everywhere ("Create listing", not "Create Listing").
- Name things as the backend does in user terms: "Viewing" (not appointment) in client‑facing copy; "Appointment" is acceptable in the professional calendar but the UI label is **Viewing** for consistency.
- Errors say what happened and what to do: "This time slot was just taken. Pick another time." (409 on booking).
- AI copy: "Suggested by AI — review before sending." Never "AI says"; never anthropomorphic names.
- Numbers: locale formatting; PK display uses lakh/crore grouping when the market config says so; currency code shown for non‑local currencies.
- Dates: relative for < 7 days ("2 h ago", "Tomorrow 15:00"), absolute otherwise; tooltips always show absolute date, time and time zone.

## 11. Implementation tokens

Tokens live in `src/styles/tokens.css` as CSS variables and are mapped into Tailwind v4 via `@theme inline`. Components use semantic Tailwind classes (`bg-surface`, `text-muted`, `border-default`, `bg-brand-solid`, `text-ai-fg`). A lint rule forbids raw palette classes (`bg-blue-600`) and hex values in components.

Migration from current tokens: `--primary` → `--brand-solid`; `--bg-card` → `--bg-surface`; `--text-muted` → `--fg-muted`; `--secondary`, `--accent`, `.gradient-text` removed from workspace usage.
