# Accessibility Audit — QA engagement (from 2026‑12‑15)

Target WCAG 2.2 AA. Tooling: axe‑core in Playwright (`tests/a11y/routes.spec.ts`: every route, plus "when data fails" and "not found" states, plus skip link), keyboard spec (`tests/a11y/keyboard.spec.ts`).

| Check | Result |
|---|---|
| axe on every route × desktop, 375 px, RTL (mocked API) | 2026‑12‑15: passed (three timeouts under machine load, re‑run alone 33/33) |
| Signed‑in axe sweep (WCAG 2.2 AA tags) on the real backend | Frontend session 86: 60 page views, 0 violations |
| Keyboard navigation | Passes on `next start`; fails on `next dev` only (dev tools portal, KI‑FE‑177) |
| Screen reader (VoiceOver/NVDA) manual pass | **Not done**: needs a person; recommended before launch |
| Colour contrast for white‑label colours | Enforced: a tenant colour that fails contrast is not applied (`passesBrandContrast`) |
| Session and error flows (session 6): session‑ended dialog, cross‑tab sign‑out, 429 countdowns, `ConfirmDialog` failures, form errors | Code + Jest (jsdom: roles, names, element replacement, axe). Defects QA‑FE‑007 fixed (silent archive failure, repeated alert not re‑announced, unnamed fields on the retired appointment form). Dialog: Radix focus trap, labelled, not dismissible by Escape by design, "new tab" stated in all three languages. Cross‑tab sign‑out is a full navigation to sign‑in (title announced). |
| Retired admin screens (`/admin/clients`, `/admin/developers`) | Name / email fields without accessible names; super admins only, not in the nav: recorded, not fixed |

Real assistive technology (VoiceOver / NVDA) remains **not done**: jsdom checks markup and element changes, not what a screen reader actually speaks.
