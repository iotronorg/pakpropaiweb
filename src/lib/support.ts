/** Support's WhatsApp is the platform number (digits with country code); "" when unset, and links to it are hidden. */
export const SUPPORT_WHATSAPP = (process.env.NEXT_PUBLIC_WA_DEMO_NUMBER ?? "").replace(/\D/g, "");
