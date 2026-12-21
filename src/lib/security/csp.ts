/**
 * Content Security Policy (FE-FOUND-018, FRONTEND_ARCHITECTURE §"XSS").
 *
 * Scripts: a fresh nonce per request plus 'strict-dynamic' — Next attaches the
 * nonce to its own scripts during SSR (it reads it from the request's CSP
 * header, set in src/proxy.ts). Every page is dynamically rendered already
 * (the root layout reads cookies/headers), so the nonce reaches every page.
 *
 * Styles keep 'unsafe-inline': React `style` attributes, Radix positioning,
 * next/font and the tenant theme <style> all rely on it, and a style nonce
 * cannot cover style attributes. Script injection is the risk CSP is for here.
 */

export interface CspOptions {
  nonce: string;
  isDev: boolean;
  apiUrl?: string;
  wsUrl?: string;
  sentryDsn?: string;
}

/** Origin of a URL ("https://api.x.com"), or null when it isn't a URL. */
export function originOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}

/** A websocket origin also needs its http(s) twin for SockJS-style fallbacks; and vice versa for API → ws. */
function wsTwin(origin: string): string {
  return origin.replace(/^http/, "ws");
}

export function buildCsp({ nonce, isDev, apiUrl, wsUrl, sentryDsn }: CspOptions): string {
  const api = originOf(apiUrl ?? "http://localhost:8000/api/v1");
  const ws = originOf(wsUrl ?? (isDev ? "ws://localhost:8001" : undefined));
  const sentry = originOf(sentryDsn);

  const connect = new Set<string>(["'self'"]);
  if (api) { connect.add(api); connect.add(wsTwin(api)); }
  if (ws) connect.add(ws);
  if (sentry) connect.add(sentry);
  if (isDev) { connect.add("ws://localhost:*"); connect.add("http://localhost:*"); }

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(isDev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    // Listing photos come from the API/media host or object storage; images can't run code.
    "img-src": ["'self'", "data:", "blob:", "https:", ...(isDev ? ["http://localhost:8000", "http://127.0.0.1:8000"] : [])],
    "font-src": ["'self'", "data:"],
    "connect-src": [...connect],
    "media-src": ["'self'", "blob:", "https:"],
    "worker-src": ["'self'", "blob:"], // Sentry replay compression worker
    "frame-src": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  const parts = Object.entries(directives).map(([k, v]) => `${k} ${v.join(" ")}`);
  // Only when the API itself is https — otherwise a local `next start` against http://localhost:8000 would break.
  if (!isDev && api?.startsWith("https:")) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}

/** 128 random bits, base64. Uses Web Crypto so it works in the proxy runtime. */
export function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
