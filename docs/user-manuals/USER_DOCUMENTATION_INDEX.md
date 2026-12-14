# User documentation index

Source of the RealTron AI user manuals. The public `/docs` portal renders the **public** files directly in this folder (`/docs/{file name in lower case, _ → -}`); files under `internal/` are never read by the site, never traced into the server build and left out of the Docker image. This index has no front‑matter, so it is not published either.

Each manual starts with front‑matter: `title`, `description`, `audience`, `category`, `order`, `visibility` (`public` | `internal`) and `updated`.

| File | Audience | Category | Visibility | Last checked against the code |
|---|---|---|---|---|
| [USER_GUIDE.md](USER_GUIDE.md) | Everyone | getting-started | public | 2026‑12‑14 |
| [WHATSAPP_CLIENT_GUIDE.md](WHATSAPP_CLIENT_GUIDE.md) | Buyers and renters | clients | public | 2026‑12‑14 |
| [SELLER_GUIDE.md](SELLER_GUIDE.md) | Private sellers and landlords | owners | public | 2026‑12‑14 |
| [ORGANIZATION_ADMIN_GUIDE.md](ORGANIZATION_ADMIN_GUIDE.md) | Owners and admins | professionals | public | 2026‑12‑14 |
| [MANAGER_GUIDE.md](MANAGER_GUIDE.md) | Team managers, sales managers, CRM operators | professionals | public | 2026‑12‑14 |
| [AGENT_GUIDE.md](AGENT_GUIDE.md) | Agents, freelance and independent agents | professionals | public | 2026‑12‑14 |
| [VIEWER_GUIDE.md](VIEWER_GUIDE.md) | Viewers | professionals | public | 2026‑12‑14 |
| [FAQ.md](FAQ.md) | Everyone | support | public | 2026‑12‑14 |
| [internal/MODERATOR_GUIDE.md](internal/MODERATOR_GUIDE.md) | Market and global moderators | administration | internal | 2026‑12‑14 |
| [internal/PLATFORM_ADMIN_GUIDE.md](internal/PLATFORM_ADMIN_GUIDE.md) | Platform admins | administration | internal | 2026‑12‑14 |

## Roles covered

Only roles that exist in `ROLE_AND_PERMISSION_MATRIX.md` have manuals. There is no investor, broker or property‑manager role in the product, so there are no manuals for them.

## How the manuals were checked

Button names and page titles come from `src/messages/en.json`. Who can see what comes from `src/lib/permissions/matrix.ts` and `components/layout/workspace/nav.ts`. WhatsApp behaviour comes from the backend (`apps/ai/tool_registry.py`, `apps/ai/confirmation.py`, `apps/whatsapp/optout.py`, `apps/whatsapp/router.py`, `apps/ai/platform_concierge.py`) and feature defaults from `apps/config/models.py`.

## Screenshots

18 screenshots in `public/help-images/` (served at `/help-images/…`), taken 2026‑12‑14 from a throw‑away backend with fictional sample data (`tests/screens/`, UX‑QA‑001). Each one's alt text ends "(sample data)" and is shown as its caption. When a screen changes, re‑take its picture with `tests/screens/take-screenshots.mjs` and review it before replacing the file.

## Keeping them current

When a change alters a button label, a menu, a role's access or a WhatsApp behaviour, update the manual in the same change and its `updated` date. No known limitations are stated in the manuals at present (KI‑FE‑179 owner replies and KI‑FE‑180 appeals were fixed on 2026‑12‑14 and the guides describe the new screens).

## Not yet included

- Urdu and Arabic versions (after the English manuals are reviewed).
