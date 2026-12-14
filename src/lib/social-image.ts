/**
 * The site-wide social preview (`src/app/opengraph-image.tsx`). A page that sets its own `openGraph` replaces
 * the inherited one, image included, so such pages list this explicitly.
 */
import en from "@/messages/en.json";

export const SOCIAL_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: en.landing.meta.title };
