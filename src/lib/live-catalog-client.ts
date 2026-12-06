import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { supabasePublicConfig } from "@/lib/supabase/config";
import { listingSlugFromLocation, mapPublicCatalog, type LiveListing } from "@/lib/live-catalog";

const LISTING_COLUMNS = [
  "id",
  "seller_id",
  "title",
  "description",
  "manufacturer",
  "model",
  "offer_type",
  "condition_code",
  "price_amount_minor",
  "price_currency",
  "price_on_request",
  "negotiable",
  "vat_mode",
  "location_country",
  "location_city",
  "created_at",
  "payload",
  "reach_runtime",
  "year",
  "operating_hours",
  "defects_disclosure",
  "known_defects",
  "categories(slug)",
  "listing_images(storage_path,is_cover,position)",
].join(",");

export type CatalogLoad =
  | { ok: true; listings: LiveListing[] }
  | { ok: false; reason: "off" | "error" };

/** Loads published listings with a fixed column list. Search text is never sent to PostgREST. */
export async function loadPublicCatalog(): Promise<CatalogLoad> {
  const config = supabasePublicConfig();
  const supabase = getSupabaseBrowserClient();
  if (!config || !supabase) return { ok: false, reason: "off" };
  const listed = await supabase
    .from("listings")
    .select(LISTING_COLUMNS)
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(200);
  if (listed.error) return { ok: false, reason: "error" };
  const rows = listed.data ?? [];
  const sellerIds = [...new Set(rows.map((row) => String((row as { seller_id?: string }).seller_id ?? "")).filter(Boolean))].slice(0, 200);
  const sellers =
    sellerIds.length === 0
      ? { data: [], error: null }
      : await supabase.rpc("get_public_seller_profiles", { seller_ids: sellerIds });
  if (sellers.error) return { ok: false, reason: "error" };
  return {
    ok: true,
    listings: mapPublicCatalog(rows, sellers.data ?? [], config.url),
  };
}

export async function loadPublicListing(slug: string): Promise<{ ok: true; listing: LiveListing | null } | { ok: false; reason: "off" | "error" }> {
  const safe = listingSlugFromLocation("/", `?slug=${slug}`);
  const config = supabasePublicConfig();
  const supabase = getSupabaseBrowserClient();
  if (!safe) return { ok: true, listing: null };
  if (!config || !supabase) return { ok: false, reason: "off" };
  const listed = await supabase.from("listings").select(LISTING_COLUMNS).eq("id", safe).eq("status", "published").maybeSingle();
  if (listed.error) return { ok: false, reason: "error" };
  if (!listed.data) return { ok: true, listing: null };
  const sellerId = String((listed.data as { seller_id?: string }).seller_id ?? "");
  const sellers = await supabase.rpc("get_public_seller_profiles", { seller_ids: [sellerId] });
  if (sellers.error) return { ok: false, reason: "error" };
  return { ok: true, listing: mapPublicCatalog([listed.data], sellers.data ?? [], config.url)[0] ?? null };
}
