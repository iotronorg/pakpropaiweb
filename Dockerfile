# ── Stage 1: dependency installer ─────────────────────────────────────────────
# Install ALL deps (including devDependencies) — TypeScript, @types/*, ESLint
# are devDeps but required by `npm run build`. The runner stage doesn't need
# node_modules at all because Next.js standalone mode bundles what it needs.
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ── Stage 2: builder ───────────────────────────────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Build-time values — not secrets; baked into the JS bundle (README "Environment variables").
# Build arguments are visible to RUN as environment variables. An empty one is unset before the build,
# so the app's own default applies (realtime on, market PK, Sentry off …) instead of an empty string.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_WS_URL
ARG NEXT_PUBLIC_REALTIME
ARG NEXT_PUBLIC_WA_DEMO_NUMBER
ARG NEXT_PUBLIC_DEFAULT_MARKET
ARG NEXT_PUBLIC_SENTRY_DSN
ARG NEXT_PUBLIC_APP_VERSION
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

RUN for v in NEXT_PUBLIC_API_URL NEXT_PUBLIC_APP_URL NEXT_PUBLIC_WS_URL NEXT_PUBLIC_REALTIME \
             NEXT_PUBLIC_WA_DEMO_NUMBER NEXT_PUBLIC_DEFAULT_MARKET NEXT_PUBLIC_SENTRY_DSN NEXT_PUBLIC_APP_VERSION; do \
      eval "val=\${$v:-}"; [ -n "$val" ] || unset "$v"; \
    done; \
    npm run build

# ── Stage 3: production runtime ───────────────────────────────────────────────
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs \
 && adduser  --system --uid 1001 nextjs

# Copy only the standalone output (no node_modules, no source)
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static   ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public         ./public

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD wget -qO /dev/null http://127.0.0.1:3000/login || exit 1

CMD ["node", "server.js"]
