/**
 * What was typed as "email or phone", as the server knows it (it matches a phone exactly, with its "+"): spaces
 * and dashes go, "00" and a bare country code become "+". A local number ("0300…") can't be completed without
 * knowing the country, so it is sent as typed and `isLocalNumber` lets the page explain (UX-J12).
 */
export function signInIdentifier(typed: string): string {
  const v = typed.trim();
  if (!/^[+\d][\d\s().-]*$/.test(v)) return v;
  const digits = v.replace(/\D/g, "");
  if (v.startsWith("+")) return `+${digits}`;
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  return digits.startsWith("0") ? digits : `+${digits}`;
}

export const isLocalNumber = (identifier: string) => /^0\d+$/.test(identifier);
