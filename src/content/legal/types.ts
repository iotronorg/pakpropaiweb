/** Legal pages are data, per language, loaded on the server only (they'd otherwise ship with every page's messages). */
export type LegalSection = { heading: string; body?: string[]; points?: string[]; after?: string[] };
export type LegalDoc = { title: string; description: string; updated: string; notice: string; sections: LegalSection[] };
export type LegalDocs = { terms: LegalDoc; privacy: LegalDoc };
