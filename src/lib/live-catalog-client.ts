import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { supabasePublicConfig } from "@/lib/supabase/config";
import {
  listingSlugFromLocation,
  mapPublicCatalog,
  PUBLIC_CATALOG_LIMIT,
  PUBLIC_LISTING_COLUMNS,
  type LiveListing,
} from "@/lib/live-catalog";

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
    .select(PUBLIC_LISTING_COLUMNS)
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(PUBLIC_CATALOG_LIMIT);
  if (listed.error) return { ok: false, reason: "error" };
  const rows = listed.data ?? [];
  const sellerIds = [...new Set(rows.map((row) => String((row as { seller_id?: string }).seller_id ?? "")).filter(Boolean))].slice(0, PUBLIC_CATALOG_LIMIT);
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
  const listed = await supabase.from("listings").select(PUBLIC_LISTING_COLUMNS).eq("id", safe).eq("status", "published").maybeSingle();
  if (listed.error) return { ok: false, reason: "error" };
  if (!listed.data) return { ok: true, listing: null };
  const sellerId = String((listed.data as { seller_id?: string }).seller_id ?? "");
  const sellers = await supabase.rpc("get_public_seller_profiles", { seller_ids: [sellerId] });
  if (sellers.error) return { ok: false, reason: "error" };
  return { ok: true, listing: mapPublicCatalog([listed.data], sellers.data ?? [], config.url)[0] ?? null };
}
