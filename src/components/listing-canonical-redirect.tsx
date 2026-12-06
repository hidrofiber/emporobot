import { listingRedirectScript } from "@/lib/listing-redirects";
import { getBasePath } from "@/lib/site";

/** Leitet alte UUID-Adressen auf die lesbare URL um, wenn die Shell ausgeliefert wird. */
export function ListingCanonicalRedirect({ entries }: { entries: readonly { id: string; slug: string }[] }) {
  const source = listingRedirectScript(entries, getBasePath());
  if (!source) return null;
  return <script id="listing-canonical-redirect" dangerouslySetInnerHTML={{ __html: source }} />;
}
