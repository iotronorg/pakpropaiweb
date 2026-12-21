import 'server-only'
import { brandTokens, isHexColor, passesBrandContrast } from '@/lib/color'

export type TenantTheme = {
  primary_color:   string
  secondary_color: string
  accent_color:    string
  logo_url:        string
  /** True when the tenant saved a theme (the backend's defaults carry no `updated_at`). */
  custom?:         boolean
}

export const PLATFORM_DEFAULTS: TenantTheme = {
  primary_color:   '#2563EB',
  secondary_color: '#4F46E5',
  accent_color:    '#0891B2',
  logo_url:        '',
}

function hexToRgb(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return [r, g, b]
}

function darkenHex(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex)
  const f = 1 - amount
  const d = (n: number) => Math.max(0, Math.round(n * f)).toString(16).padStart(2, '0')
  return `#${d(r)}${d(g)}${d(b)}`
}

function lightenHex(hex: string, lightness: number): string {
  const [r, g, b] = hexToRgb(hex)
  const l = (n: number) => Math.min(255, Math.round(n + (255 - n) * lightness)).toString(16).padStart(2, '0')
  return `#${l(r)}${l(g)}${l(b)}`
}

export function buildCssVars(theme: TenantTheme): string {
  const [pr, pg, pb] = hexToRgb(theme.primary_color)
  const [sr, sg, sb] = hexToRgb(theme.secondary_color)
  return [
    `--primary:${theme.primary_color}`,
    `--primary-dark:${darkenHex(theme.primary_color, 0.1)}`,
    `--primary-light:${lightenHex(theme.primary_color, 0.94)}`,
    `--primary-dim:rgba(${pr},${pg},${pb},0.08)`,
    `--secondary:${theme.secondary_color}`,
    `--secondary-dim:rgba(${sr},${sg},${sb},0.08)`,
    `--accent:${theme.accent_color}`,
  ].join(';')
}

/**
 * FE-ORG-002: a saved white-label colour also drives the workspace design tokens (`--ds-brand-*`,
 * FRONTEND_DESIGN_SYSTEM §1/§2.6) — only when it gives white button text 4.5:1. Otherwise (no saved theme,
 * or an older colour saved before the editor checked contrast) the RealTron tokens stay.
 */
export function workspaceBrandCss(theme: TenantTheme): string {
  const vars = workspaceBrandVars(theme)
  // `:root:root` outranks tokens.css `:root` whatever the stylesheet order.
  return vars.length ? `:root:root{${vars.join(';')}}` : ''
}

export function workspaceBrandVars(theme: TenantTheme): string[] {
  if (!theme.custom || !isHexColor(theme.primary_color) || !passesBrandContrast(theme.primary_color)) return []
  const t = brandTokens(theme.primary_color.toUpperCase())
  return [
    `--ds-brand-solid:${t.solid}`,
    `--ds-brand-solid-hover:${t.hover}`,
    `--ds-brand-subtle:${t.subtle}`,
    `--ds-brand-fg:${t.fg}`,
  ]
}

/** QA-FE-003: the root layout awaits the theme on every page, so a slow API must not hold pages up. */
export const THEME_TIMEOUT_MS = 2000

/**
 * QA-FE-006: the Host header is the client's. Only a well-formed DNS name (no port, IP literal, path or
 * spaces; at most 253 characters) is passed on; anything else gets the platform colours, and cannot become
 * a cache entry of its own. Unknown but well-formed names are the reverse proxy's to refuse (GO_LIVE).
 */
const HOSTNAME = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/

export function themeDomain(host: string): string {
  const name = host.replace(/:\d{1,5}$/, '').toLowerCase()
  return HOSTNAME.test(name) ? name : ''
}

export async function fetchTenantTheme(host: string): Promise<TenantTheme> {
  // QA-FE-003: server-side, so the server's address for the API (as for public listings); the E2E tests
  // point it at their mock instead of whatever answers on localhost:8000.
  // `||`, not `??`: docker-compose.prod.yml passes an unset API_INTERNAL_URL as an empty string.
  const base = process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1'
  try {
    // The server can't send another Host, so the visitor's domain is named (FBG-074).
    const domain = themeDomain(host)
    const res = await fetch(`${base}/theme/${domain ? `?domain=${encodeURIComponent(domain)}` : ''}`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(THEME_TIMEOUT_MS),
    })
    if (!res.ok) return PLATFORM_DEFAULTS
    return themeFromApi(await res.json())
  } catch {
    return PLATFORM_DEFAULTS
  }
}

/**
 * The colours are written into a raw <style> element on every page, so only `#RRGGBB` values pass
 * (KI-FE-129). The backend validates the same pattern; this keeps a bad row or a wrong API answer from
 * becoming markup.
 */
export function themeFromApi(data: Partial<Record<keyof TenantTheme, unknown>> & { updated_at?: unknown }): TenantTheme {
  const color = (v: unknown, fallback: string) => (typeof v === 'string' && isHexColor(v) ? v : fallback)
  return {
    custom:          !!data.updated_at,
    primary_color:   color(data.primary_color, PLATFORM_DEFAULTS.primary_color),
    secondary_color: color(data.secondary_color, PLATFORM_DEFAULTS.secondary_color),
    accent_color:    color(data.accent_color, PLATFORM_DEFAULTS.accent_color),
    logo_url:        typeof data.logo_url === 'string' ? data.logo_url : '',
  }
}
