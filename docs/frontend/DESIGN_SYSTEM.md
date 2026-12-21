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
6. **Something waiting for the person goes where they land.** An invitation, an approval or a request is shown on the page each kind of account opens first (the workspace banner, and on `/client` the invitation itself with Accept), not only on a page they'd have to know about. (UX‑J10)
7. **Conflicts say who and what next.** A 409 is turned into words that name the person or thing and offer the way forward ("Bilal is already in your team… use Manage"; "an invite is waiting… See pending invites"), never the server's sentence.
8. **Dialog bodies are already padded.** `DialogContent` pads its body (`px-6 pb-4`); content inside adds no side padding of its own.
9. **Offer only actions that can work.** A button whose server answer is known to be a refusal in this state (Manage subscription without a subscription, inviting an agent with no free seat) is hidden or explained in place, not left to fail. (UX‑J11)
10. **A promise needs a record.** Copy that says someone will act ("we'll send an invoice") is only shown when the request is stored and reaches that someone; it stays visible until it's done or withdrawn. (UX‑J11)
11. **Never take away what is on screen.** A refresh that fails for a passing reason keeps the data and the form, and says so in a note (`lib/query-client.ts`, `ConnectionNote`). Only a refusal replaces content. (UX‑J13)
12. **A save answers.** It works or fails at once, offline too, and a failure keeps what was typed. Never an endless spinner. (UX‑J13)
13. **Shown once means guarded.** Anything that can't be shown again (recovery codes, a new API key) must not depend on data that can reload, and leaving before it's saved asks first. (UX‑J12)
14. **Take codes as people have them.** Spaces, dashes and Arabic or Persian digits are accepted; no `maxLength` on a field that is cleaned (`AppCodeField`, `cleanCode`, `cleanAnyCode`). (UX‑J12)
15. **Don't blame the person for our fault.** "Wrong code" only when the server said so; a lost connection or a server error says that, and keeps the input. (UX‑J12)
16. **Show what a decision is about.** A flag, a report or an appeal names the thing it points to, with a link, on the same page. (UX‑J14)
17. **A queue moves forward.** "Next" never returns to something just passed over, and the end of the queue says what is still open. A mark like "High priority" is only for the few. (UX‑J14)
18. **Backend names in the person's language.** Default names go through `lib/labels.ts`; names people typed are shown as typed. (UX‑RTL)
19. **Name it, don't number it.** Anything people stop, restart, delete or pay for is called by its name in the list, the button and the confirmation; an id is a fallback only. (UX‑AI)
20. **A figure leads to its rows.** A count that asks for attention links to exactly the things counted, and Back returns to the same list. (UX‑AI)
21. **Money is confirmed by the record, not the address.** "Received" only when the payment's own status says so. (UX‑AUD‑077)
22. **Closing asks why, opening doesn't.** A move that closes something (a lead to Lost) says what changes and takes an optional reason in one dialog (`LostReasonDialog`); ordinary moves stay one step with Undo. (UX‑J16)
23. **A dead end names the step before it.** When a feature needs something set up first (a WhatsApp number before templates), say that step and link to it, not the step after. (UX‑AUD‑078)
24. **One word, one count.** A figure name means the same thing on every page ("won" = in a won stage); success figures never include failures (lost leads). (UX‑AUD‑082)
25. **Labels are whole or absent.** Chart labels are never truncated; show fewer of them instead. (UX‑AUD‑083)
26. **Don't show a switched-off feature's zeros.** Figures for a module that is off (deal lock) are hidden, not shown as 0. (UX‑AUD‑085)
27. **24 px or more to tap.** Every control, including a toast's × and a "Back to …" link, is at least 24×24 px (`p-1` around a 16 px icon; `min-h-6` on text links); pull it back with a negative margin if the look must not change. (UX‑AUD‑091)
28. **A scrolling region can be focused.** A box that scrolls on its own and may hold no link or button (a message list) gets `tabIndex={0}` and a focus ring. (UX‑AUD‑089)
29. **Check Safari, not only Chrome.** Journeys are also run in WebKit (`E2E_BROWSERS=1`, projects `webkit` and `webkit-iphone`): navigation races, scrollbars and touch sizes differ there. (UX‑XB)
30. **Say a time zone by its name.** Show `formatZoneName(zone, locale)` (“Pakistan Standard Time”, translated), never the IANA id (“Asia/Karachi”); write the sentence so a long name fits (“Times are in {zone}”). (UX‑AUD‑093)
31. **One feature, one name, in every language.** A translated name is checked against the sidebar entry it leads to. (UX‑AUD‑092)
32. **A detail page says what's next.** Above the tabs, the one or two things a person would do now (reply, the next booked visit, book one), and nothing when there is nothing to do; plus a "← All …" link back to its list. (UX‑AUD‑098)
33. **Truncate in the text's own direction.** Mixed‑language text that may be cut goes in a `bdi dir="auto"` that is itself the truncating box; a title inside a translated sentence is isolated (`t.rich` + `<bdi>`). (UX‑AUD‑100, 101)
34. **Keyboard hints for keyboards only.** Shortcut hints use `pointer-coarse:hidden`. (UX‑AUD‑099)
35. **Full‑height screens have a floor.** A screen sized to the viewport (inbox) gets a minimum height so at 200 % zoom the page scrolls instead of squeezing its content. (UX‑AUD‑102)
36. **A link to another record looks like a link.** In a row's meta line or a details panel, a name that opens a different record (the lead on a task, the listing in an offer) is `text-brand-fg`; the name that opens the row itself stays in the text colour. (UX‑AUD‑106)
37. **Small controls get a big target.** A 16 px tick box or icon sits in a padded label or button: 32 px with a mouse, 44 px on touch (`pointer-coarse:`), pulled back with a negative margin so the look is unchanged. (UX‑AUD‑107)
38. **A dead end says why, not "not found".** When a step can't work any more (the listing stopped taking bookings), say what happened, hide the controls that can't work, and offer the way that can (message the agent, cancel). No **Try again** for an answer that won't change. (UX‑AUD‑108)
39. **A booked day names its weekday.** A visit date a person must act on is written with the day of the week (`formatDateTime(…, { weekday: true })`, `formatDayLong`). (UX‑AUD‑109)
40. **Don't show two empty boxes.** A second, optional field of the same kind (a pinned note beside a new note) waits behind an "Add …" button until it has content. (UX‑AUD‑111)
41. **Whatever a person booked, they can find again.** A client's upcoming viewings are on `/client`, not only behind a message link. (UX‑AUD‑105)
42. **A week is seven days you can read.** Use columns only where each is wide enough for a name (≥ ~130 px); otherwise stack the days. Show empty days ("No viewings") so the week's shape is clear. (UX‑AUD‑113)
43. **A scrolled strip shows where you are.** A tab or link strip that scrolls sideways brings the current item into view by moving the strip's own `scrollLeft`. Not `scrollIntoView` on page load: Chrome then starts keyboard navigation at that item, and the first Tab skips "Skip to content" (found by the skip‑link suite). (UX‑AUD‑115)
44. **Dates people type are their dates.** A day range a person enters (exports, filters) is sent as their midnights in their time zone, and the help names the zone. (UX‑AUD‑117)
