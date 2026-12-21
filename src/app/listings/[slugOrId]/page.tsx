import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ListingPage, LoadFailed, NotPublic, SimilarListings, getPublicListing, isUuid, listingPath } from "@/features/public-listing";

/**
 * SCR-PUB-011 public listing (FE-PUB-002). `/listings/{id | reference | slug}`; the backend's slug is
 * the canonical address (other forms redirect to it). Not public → 404, except for a signed-in visitor
 * who opened it by id (a notification link): they may manage it, so the page explains and shows the
 * status banner (not indexed).
 */
type Props = { params: Promise<{ slugOrId: string }> };

function decode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const key = decode((await params).slugOrId);
  const result = await getPublicListing(key);
  if (result.kind !== "found") {
    const t = await getTranslations("publicListing");
    return { title: `${t("notPublicTitle")} — RealTron AI`, robots: { index: false } };
  }
  const l = result.listing;
  const description = (l.description || `${l.title}, ${l.location}, ${l.city}`).replace(/\s+/g, " ").slice(0, 160);
  const image = l.images[0];
  return {
    title: `${l.title} — RealTron AI`,
    description,
    alternates: { canonical: listingPath(l.slug) },
    openGraph: {
      type: "website",
      title: l.title,
      description,
      url: listingPath(l.slug),
      ...(image ? { images: [{ url: image.url, ...(image.width && image.height ? { width: image.width, height: image.height } : {}) }] } : {}),
    },
  };
}

export default async function PublicListingRoute({ params }: Props) {
  const key = decode((await params).slugOrId);
  const result = await getPublicListing(key);
  const jar = await cookies();
  const signedIn = jar.has("access_token") || jar.has("refresh_token");

  if (result.kind === "error") return <LoadFailed />;
  if (result.kind === "not_public") {
    if (signedIn && isUuid(key)) return <NotPublic manageId={key} />;
    notFound();
  }
  if (key !== result.listing.slug) permanentRedirect(listingPath(result.listing.slug));
  return (
    <ListingPage
      listing={result.listing}
      signedIn={signedIn}
      similar={
        <Suspense fallback={null}>
          <SimilarListings listing={result.listing} />
        </Suspense>
      }
    />
  );
}
