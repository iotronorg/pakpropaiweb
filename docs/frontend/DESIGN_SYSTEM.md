# Design System (index)

The design system is defined in **[FRONTEND_DESIGN_SYSTEM](FRONTEND_DESIGN_SYSTEM.md)** ("Quiet confidence", owner‑confirmed 2026‑12‑14). This page is the entry point the UI/UX programme asked for. It points to each standard and adds only the usability rules from the 2026‑12‑17 audit, so nothing is defined twice.

| Standard | Where |
|---|---|
| Design principles | FRONTEND_DESIGN_SYSTEM §1 |
| Colour (primitives, semantic tokens, status mapping, contrast, white‑label) | §2; tokens in `src/app/globals.css` / `src/styles/tokens.css`; lint forbids raw palette classes |
| Typography (Inter, IBM Plex Sans Arabic, Noto Naskh Arabic; scale) | §3 |
| Spacing, layout grid, radii, borders, elevation | §4 |
| Icons (Lucide; RTL mirroring) | §5 |
| Components (`src/components/ui/`) | §6, §7; gallery at `/dev/ui` (development only) |
| Interaction, forms, confirmation, undo, loading, empty states | §8 |
| Responsive breakpoints and module rules | §9 |
| Content and microcopy | §10; all copy in `src/messages/{en,ar,ur}.json` |
| Landing and `/docs` art direction | [LANDING_PAGE_REDESIGN](LANDING_PAGE_REDESIGN.md) |

## Motion (summary of §8; owner decision 2026‑12‑17: option A in the workspace, option C on public pages)

- Hover/press 150 ms ease‑out; drawers and dialogs 200 ms slide + fade; list reorder 200 ms.
- Progress bars may animate their width (300 ms), as the setup progress does.
- `prefers-reduced-motion: reduce` → no transforms (`motion-reduce:` utilities; `framer-motion` reads the preference).
- **Not used in the workspace:** page transitions, animated counters, parallax, confetti, staggered card entrances. The landing page and `/docs` may use richer CSS‑only motion on the same tokens.
- **Workspace, change motion only (A):** content fades in after loading; a few rows added or removed fade in (brief highlight) or out where they were; a number that changes after loading is highlighted for a moment (not counted up); a save that worked shows a check on its button. Helpers: `src/lib/motion.ts`, `PresentRows`, `DataTable` (built in), `StatTile`, `Button done` (or `justDone` with `useJustDone` for a form rebuilt after its save).
- **Public pages, livelier (C):** scroll reveals, the hero example plays once, cards that lead somewhere lift on hover, a chosen photo fades in. CSS only, visible without motion.
- All of it is off for `prefers-reduced-motion` and in print. No new dependency.

## Usability rules added by the 2026‑12‑17 audit

1. **Say it, then link it.** Guidance that names a screen ("set your viewing hours") carries a link to that screen. External manuals are secondary links.
2. **First‑run progress persists until done.** One‑time welcomes may be dismissed. Unfinished setup stays visible as a compact progress card, which disappears by itself when finished.
3. **Show nothing while unsure.** A card whose existence depends on loaded data renders only once that data has answered, so it never flashes on and off.
4. **Every menu item goes somewhere new.** No entries that redirect back to the current page.
5. **One primary action per region.** In a card with several actions, the first in‑app action is `primary`, others `secondary`, and dismiss is `ghost`.
