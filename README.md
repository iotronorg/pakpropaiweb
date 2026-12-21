# RealTron — Web App (`pakpropaiweb`)

Next.js web app for RealTron (PakProp AI): the organization workspace (`/w/<org>` — leads, inbox,
pipeline, listings, calendar, team, settings), the platform console (`/admin`), moderation
(`/moderation`), consumer pages (`/client`, public listings, viewing and comparison links) and account
pages. WhatsApp is the main channel for clients; this app is for the people who work the leads and run
the platform.

It talks to the Django backend (`pakpropai`) over its REST API (`/api/v1/`) and WebSockets (`/ws/`).

| | |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Data | TanStack Query; API client generated from the backend's OpenAPI schema (orval) |
| UI | Tailwind CSS 4, Radix primitives, `src/components/ui` design system |
| Languages | English, Urdu, Arabic (right‑to‑left) — `src/messages/{en,ur,ar}.json` |
| Tests | Jest + Testing Library + MSW (unit/component), Playwright (smoke + accessibility, mocked API) |

Project documentation lives in `docs/frontend/` (specification, architecture, design system, role
matrix) and the working trackers in `docs/frontend/development/`.

---

## Contents

- [Requirements](#requirements)
- [Environment variables](#environment-variables)
- [Local development](#local-development)
- [Checks and tests](#checks-and-tests)
- [Updating the API client](#updating-the-api-client)
- [Production deployment](#production-deployment)
- [Troubleshooting](#troubleshooting)

---

## Requirements

| Tool | Version | Notes |
|---|---|---|
| Node.js | **20.9 or newer** (Next.js 16 minimum) | CI and the Docker images use Node 24 |
| npm | 10+ | comes with Node |
| Docker | 24+ | only for the Docker routes and for running the backend |
| Backend `pakpropai` | the version this app's schema came from | see [Backend version](#backend-version) |

---

## Environment variables

All variables are listed, with comments, in **[`.env.example`](.env.example)**. Copy it to
`.env.local` for local work (`.env*` files are git‑ignored; only `.env.example` is committed).

> **Build time vs run time.** Every `NEXT_PUBLIC_*` value is compiled into the JavaScript at
> `npm run build` / `docker build`. Changing one means **rebuilding**, not restarting. They end up in the
> browser, so never put a secret in one. The API address is also written into the page's
> Content‑Security‑Policy: if it is wrong, the browser blocks every API call.

| Variable | When | Required | Default | Purpose |
|---|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | build | **yes** | `http://localhost:8000/api/v1` | Backend API base URL (with `/api/v1`) |
| `API_INTERNAL_URL` | run | no | `NEXT_PUBLIC_API_URL` | How the Next server reaches the API for server‑rendered public listing pages (e.g. an internal Docker address) |
| `NEXT_PUBLIC_WS_URL` | build | no | API origin with `ws://`/`wss://` | WebSocket base, only if `/ws/` isn't on the API host |
| `NEXT_PUBLIC_REALTIME` | build | no | on | `off` disables live updates (screens fall back to polling) |
| `NEXT_PUBLIC_APP_URL` | build | recommended | `https://realtron.ai` | Public URL of this app (absolute links in page metadata) |
| `NEXT_PUBLIC_WA_DEMO_NUMBER` | build | no | empty | Platform WhatsApp number on consumer pages (digits with country code); empty hides the button |
| `NEXT_PUBLIC_DEFAULT_MARKET` | build | no | `PK` | Market used if the markets API can't be read |
| `NEXT_PUBLIC_SENTRY_DSN` | build | no | off | Sentry error reporting (no DSN = off) |
| `NEXT_PUBLIC_APP_VERSION` | build | no | — | Release name sent to Sentry |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | build | no | — | Upload source maps to Sentry during the build (CI secret, not for the browser) |
| `CSP_REPORT_ONLY` | run | no | enforced | `1` = send the CSP as report‑only while rolling out to a new environment |
| `NEXT_PUBLIC_WS_HOST` | build | no | page host | Legacy voice page only |

`PORT` and `HOSTNAME` set where the production server listens (the Docker images use `3000` and
`0.0.0.0`).

---

## Local development

### 1. Start the backend

The app needs the backend API on `http://localhost:8000`. In the backend repository (`pakpropai`):

```bash
cp .env.example .env          # first time; see the backend README for the values
docker compose up             # API (and /ws/) on http://localhost:8000
```

Backend settings that matter for this app (in the backend's `.env`):

```env
FRONTEND_URL=http://localhost:3000     # allows this app's origin (CORS, CSRF)
AUTH_COOKIE_DOMAIN=                    # empty locally (host-only cookies)
```

Create users to sign in with (backend README, "seed" section):

```bash
docker compose exec web python manage.py seed_data         # demo admin, agent, developer, clients, listings, leads
docker compose exec web python manage.py createsuperuser   # your own admin account
```

### 2. Install and configure the app

```bash
cd pakpropaiweb
npm ci
cp .env.example .env.local    # the defaults point at http://localhost:8000
```

### 3. Run with hot reload

```bash
npm run dev
```

Open http://localhost:3000. You are sent to `/login`. Sign in with a phone number or email and password.
After sign‑in you land in the admin console (platform staff), your organization's workspace `/w/<org>`
(organization members), `/moderation` (moderators) or `/client` (consumers).

Use `localhost` (not `127.0.0.1`) in the browser, so that the auth cookies set by the API on
`localhost:8000` are sent back.

### Run a production build locally

```bash
npm run build
npm start                     # http://localhost:3000
```

Or the same thing in Docker (no local Node needed; the backend still runs separately):

```bash
docker compose up --build     # uses Dockerfile.dev, http://localhost:3000
# another API:  NEXT_PUBLIC_API_URL=http://host.example:8000/api/v1 docker compose up --build
```

---

## Checks and tests

These are what CI runs (`.github/workflows/frontend-ci.yml`) on pushes and pull requests to
`development` and `main`. CI only checks; it doesn't deploy.

```bash
npx tsc --noEmit              # type check
npm run lint                  # ESLint, whole repository, fails on any warning
npx jest                      # unit and component tests
npm run api:check             # generated API client matches openapi/openapi.yaml
npm run build                 # production build

# Browser tests: smoke + accessibility (axe), desktop / 375 px phone / Arabic RTL.
# The API is mocked in the browser, so no backend is needed.
npx playwright install chromium              # first time
npm run build && E2E_SERVER=start npx playwright test
npx playwright test tests/a11y               # accessibility only
```

Without `E2E_SERVER=start`, Playwright uses (or reuses) `npm run dev`.

---

## Updating the API client

`src/lib/api/generated/` is generated from `openapi/openapi.yaml`, the backend schema snapshot. Never
edit the generated files by hand.

```bash
# 1. Export the schema from the backend (in the backend repo):
python manage.py spectacular --validate --file /path/to/openapi.yaml
# 2. In this repo:
npm run api:schema -- /path/to/openapi.yaml   # copy it to openapi/openapi.yaml
npm run api:generate                          # regenerate the client
npx tsc --noEmit                              # fix anything the schema change broke
npm run api:check
```

### Backend version

This app must be deployed with the backend version its `openapi/openapi.yaml` came from. Deploy the
backend first when both change. The current snapshot is from backend session 49
(`docs/frontend/development/DEVELOPMENT_STATUS.md` names the exact state).

---

## Production deployment

### What the setup must look like

```
https://app.your-domain.com   → this app (Node server, port 3000)
https://api.your-domain.com   → backend: /api/v1/ (HTTP) and /ws/ (WebSockets, daphne)
```

- **One registrable domain, HTTPS on both hosts.** Sign‑in uses httpOnly cookies set by the API with
  `SameSite=Lax`. The app and the API must be sub‑domains of the same domain (`app.` + `api.`), or the
  browser won't send the cookies. Two unrelated domains (for example `*.vercel.app` + `*.onrender.com`)
  will **not** keep you signed in.
- **Backend `.env`:**

  ```env
  FRONTEND_URL=https://app.your-domain.com          # exact origin, no trailing slash
  AUTH_COOKIE_DOMAIN=.your-domain.com               # share the auth cookies between app. and api.
  ALLOWED_FRONTEND_ORIGINS=                         # extra app origins (e.g. a preview host), comma-separated
  WHATSAPP_PUBLIC_NUMBER=+92...                     # platform number on public listings
  CONFIG_UNFROZEN_FLAGS=                            # keep empty unless a frozen module is signed off
  ```

- **`/ws/` routed to the backend's ASGI server** on the API host. Live updates connect to
  `wss://api.your-domain.com/ws/...`. If `/ws/` isn't routed yet, build with `NEXT_PUBLIC_REALTIME=off`.
- **Images:** listing photos are plain `<img>` tags; the Content‑Security‑Policy allows any `https:` image
  host, so Cloudinary (the backend's media storage) needs no setting here.
- **Build values for this app:** at least `NEXT_PUBLIC_API_URL=https://api.your-domain.com/api/v1` and
  `NEXT_PUBLIC_APP_URL=https://app.your-domain.com`.

Security headers are set by the app itself on every response: a per‑request nonce
Content‑Security‑Policy (`src/proxy.ts`, `src/lib/security/csp.ts`), plus `X-Frame-Options`,
`X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy` (`next.config.ts`).

### Docker on your server (owner decision 2026‑12‑12: both apps in Docker, deployed by the owner)

`Dockerfile` builds a small standalone image: non‑root user, health check, port 3000. Every `NEXT_PUBLIC_*`
value in the table above is a build argument. `docker-compose.prod.yml` passes them from an env file and
binds the port to `127.0.0.1`, for a reverse proxy on the same host.

```bash
cp .env.production.example .env.production      # fill in; never commit it
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
docker compose --env-file .env.production -f docker-compose.prod.yml ps   # "healthy" after ~30 s
```

The compose file refuses to build without `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_APP_URL`. Changing a
`NEXT_PUBLIC_*` value means `up -d --build` again; `API_INTERNAL_URL` and `CSP_REPORT_ONLY` only need
`up -d`. To roll back, set `IMAGE_TAG` to the previous tag and `up -d` (the old image is still local).

**One server for both apps.** The backend runs from its repo (`pakpropai/docs/runbooks/deploy.md`: `web`
on 127.0.0.1:8000, `ws` on 127.0.0.1:8001). Leave `API_INTERNAL_URL`
empty: server‑rendered pages then use the public API address. The backend's ports accept only the proxy on
127.0.0.1, and it redirects plain HTTP to HTTPS, so `http://host.docker.internal:8000` doesn't work. One Caddy file then serves both hosts
with automatic HTTPS:

```caddy
app.your-domain.com {
    reverse_proxy 127.0.0.1:3000
}
api.your-domain.com {
    handle /ws/* {
        reverse_proxy 127.0.0.1:8001
    }
    handle {
        reverse_proxy 127.0.0.1:8000
    }
}
```

With nginx, the API host needs the two upstreams from the backend's deploy runbook, and this app:

```nginx
server {
    listen 443 ssl;
    server_name app.your-domain.com;
    ssl_certificate     /etc/letsencrypt/live/app.your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/app.your-domain.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
server { listen 80; server_name app.your-domain.com; return 301 https://$host$request_uri; }
```

Certificate: `sudo certbot --nginx -d app.your-domain.com`. Backend `.env` for this layout:
`FRONTEND_URL=https://app.your-domain.com`, `AUTH_COOKIE_DOMAIN=.your-domain.com`.

### After every deployment

1. Open `https://app.your-domain.com/login`. The page loads with styles, and the response has a
   `Content-Security-Policy` header whose `connect-src` names your API and `wss://` host.
2. Sign in. You land in the right place for the account (console, workspace, moderation or client), and
   a page reload keeps you signed in (cookies shared correctly).
3. Open the workspace inbox or leads. No CORS or CSP errors in the browser console, and live updates
   connect (Network → WS → `/ws/agent/org/<id>/` status 101).
4. Open a public listing link (server‑rendered: it checks `API_INTERNAL_URL`/`NEXT_PUBLIC_API_URL` from
   the server side). Photos load.
5. Arabic: switch the language. The page turns right‑to‑left.

---

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Signed in, then immediately signed out (or every call answers 401) | App and API not on the same registrable domain, `AUTH_COOKIE_DOMAIN` not set, or not HTTPS. Locally: browsing `127.0.0.1` instead of `localhost` |
| Browser console: "Refused to connect … Content Security Policy" | The bundle was built with another `NEXT_PUBLIC_API_URL`/`NEXT_PUBLIC_WS_URL`. Rebuild with the right values |
| CORS error on every API call | Backend `FRONTEND_URL` / `ALLOWED_FRONTEND_ORIGINS` doesn't match the app's exact origin |
| Changed an env value, nothing changed | `NEXT_PUBLIC_*` values are build time: rebuild the app/image |
| Pages without styles or scripts (404 on `/_next/static/…`) when running `server.js` yourself | Copy `public` and `.next/static` next to the standalone server (the Dockerfiles do this) |
| Live updates never arrive | `/ws/` not routed to the backend's ASGI server, or the WS origin check rejects the app origin (`ALLOWED_FRONTEND_ORIGINS`). `NEXT_PUBLIC_REALTIME=off` falls back to polling |
| Listing photos broken | Media host missing from `images.remotePatterns` in `next.config.ts` |
