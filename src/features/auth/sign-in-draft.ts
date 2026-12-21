/**
 * UX-J12: the phone number typed on /login, carried to /forgot-password so it isn't typed twice. Module memory
 * only (never the URL or storage, it is personal data), and read once.
 */
let draft = "";

export function keepPhoneForReset(phone: string): void {
  draft = phone;
}

export function takePhoneForReset(): string {
  const phone = draft;
  draft = "";
  return phone;
}
