/**
 * Pages that work signed out but still ask who the visitor is (`auth/me/`): a failed session there
 * means "signed out", not "go to sign-in" (FE-PUB-002/003). The proxy lets the same pages through.
 *
 *   /listings/…                     public listing (the manager banner asks)
 *   /l/{token}                      message link, before the token is traded
 *   /saved-searches/{id}?stop=…     an alert's stop link
 */
export function worksSignedOut(pathname: string, search: string): boolean {
  if (pathname.startsWith("/listings/") || pathname.startsWith("/l/")) return true;
  return pathname.startsWith("/saved-searches/") && new URLSearchParams(search).has("stop");
}
