/**
 * Pages that work signed out but still ask who the visitor is (`auth/me/`): a failed session there
 * means "signed out", not "go to sign-in" (FE-PUB-002/003). The proxy lets the same pages through.
 *
 *   /listings/…                     public listing (the manager banner asks)
 *   /l/{token}                      message link, before the token is traded
 *   /saved-searches/{id}?stop=…     an alert's stop link
 *   /viewings/…, /threads/…         message-link pages: signed out they ask for the WhatsApp code (FE-PUB-004)
 *   /compare                        the public comparison
 *   /payments/return                a buyer back from the payment provider (UX-AUD-044)
 *   /suspended                      the account was deactivated; the page ends the session (SCR-AUTH-010)
 */
const PREFIXES = ["/listings/", "/l/", "/viewings/", "/threads/"];

export function worksSignedOut(pathname: string, search: string): boolean {
  if (pathname === "/compare" || pathname === "/suspended" || /^\/payments\/return\/?$/.test(pathname) || PREFIXES.some((p) => pathname.startsWith(p))) return true;
  return pathname.startsWith("/saved-searches/") && new URLSearchParams(search).has("stop");
}
