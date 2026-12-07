import { NotPublic } from "@/features/public-listing";

/** A listing that isn't public or doesn't exist (HTTP 404). */
export default function ListingNotFound() {
  return <NotPublic />;
}
