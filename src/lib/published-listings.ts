import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { isPagesExport } from "@/lib/indexing";
import { assignListingPaths } from "@/lib/listing-path";
import { PUBLISHED_LISTING_CACHE } from "@/lib/listing-redirects";
import { mapPublicCatalog, PUBLIC_CATALOG_LIMIT, PUBLIC_LISTING_COLUMNS, type LiveListing } from "@/lib/live-catalog";
import { assertIonosSupabaseEnv } from "@/lib/supabase-public-key";

export type IndexableListing = LiveListing & { slug: string; path: string };

const SAMPLE_ONLY = "Der Build verwendet nur den Beispielkatalog.";

let pending: Promise<IndexableListing[]> | null = null;

export function loadPublishedListings() {
  if (isPagesExport()) return Promise.resolve([]);
  if (!pending) {
    pending = loadUncached().catch((error: unknown) => {
      pending = null;
      throw error;
    });
  }
  return pending;
}

export function indexableListings(rows: unknown, sellers: unknown, supabaseUrl: string, warn: (message: string) => void = () => undefined) {
  if (!Array.isArray(rows)) {
    warn(`Die Katalogantwort ist ungültig. ${SAMPLE_ONLY}`);
    return [];
  }
  if (rows.length >= PUBLIC_CATALOG_LIMIT) {
    warn(
      `Die öffentliche Liste ist auf ${PUBLIC_CATALOG_LIMIT} Inserate begrenzt. Weitere Seiten folgen in einem späteren Schritt.`,
    );
  }
  const mapped = mapPublicCatalog(rows, Array.isArray(sellers) ? sellers : [], supabaseUrl);
  const paths = assignListingPaths(mapped);
  const byId = new Map(paths.map((item) => [item.id, item]));
  const listings: IndexableListing[] = [];
  for (const listing of mapped) {
    const assigned = byId.get(listing.id);
    if (!assigned) continue;
    listings.push({ ...listing, slug: assigned.slug, path: assigned.path });
  }
  return listings;
}

export async function readPublishedListings(input: {
  url: string;
  anonKey: string;
  fetchImpl?: typeof fetch;
  warn?: (message: string) => void;
}) {
  const warn = input.warn ?? ((message: string) => console.warn(`[emporobot] ${message}`));
  const url = input.url.trim();
  const anonKey = input.anonKey.trim();
  if (!url && !anonKey) {
    warn(`NEXT_PUBLIC_SUPABASE_URL oder NEXT_PUBLIC_SUPABASE_ANON_KEY fehlt. ${SAMPLE_ONLY}`);
    return [];
  }
  assertIonosSupabaseEnv(url, anonKey);
  const origin = publicOrigin(url);
  if (!origin) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL muss https sein und ohne Zugangsdaten. Der Build wird abgebrochen.");
  }
  const fetchImpl = input.fetchImpl ?? fetch;
  try {
    const listed = await requestJson(fetchImpl, listingUrl(origin), anonKey);
    if (!Array.isArray(listed)) {
      throw new Error("Die Katalogantwort ist ungültig. Der Build wird abgebrochen.");
    }
    const sellerIds = [...new Set(listed.map((row) => sellerIdOf(row)).filter((id) => id.length > 0))].slice(0, PUBLIC_CATALOG_LIMIT);
    const sellers =
      sellerIds.length === 0
        ? []
        : await requestJson(fetchImpl, rpcUrl(origin), anonKey, {
            method: "POST",
            body: JSON.stringify({ seller_ids: sellerIds }),
          });
    if (sellerIds.length > 0 && !Array.isArray(sellers)) {
      throw new Error("Die Verkäuferantwort ist ungültig. Der Build wird abgebrochen.");
    }
    return indexableListings(listed, sellers, origin.origin, warn);
  } catch (error) {
    if (error instanceof Error && error.message.includes("Der Build wird abgebrochen")) throw error;
    throw new Error("Veröffentlichte Inserate konnten nicht gelesen werden. Der Build wird abgebrochen.", { cause: error });
  }
}

async function loadUncached() {
  if (isPagesExport()) return [];
  const rows = process.env.EMPOROBOT_LISTING_FIXTURE === "1" ? await readFixture() : await readFromEnv();
  await persist(rows);
  return rows;
}

async function readFromEnv() {
  if (isPagesExport()) return [];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  if (!url.trim() && !anonKey.trim()) {
    console.warn(`[emporobot] NEXT_PUBLIC_SUPABASE_URL oder NEXT_PUBLIC_SUPABASE_ANON_KEY fehlt. ${SAMPLE_ONLY}`);
    return [];
  }
  assertIonosSupabaseEnv(url, anonKey);
  if (process.env.VITEST) return [];
  return readPublishedListings({ url, anonKey });
}

async function readFixture() {
  const file = process.env.EMPOROBOT_PUBLISHED_LISTINGS_FILE?.trim() ?? "";
  const warn = (message: string) => console.warn(`[emporobot] ${message}`);
  if (!file) {
    warn(`Die Fixture für veröffentlichte Inserate fehlt. ${SAMPLE_ONLY}`);
    return [];
  }
  const parsed = JSON.parse(await readFile(file, "utf8")) as { supabaseUrl?: unknown; listings?: unknown; sellers?: unknown };
  const supabaseUrl = typeof parsed.supabaseUrl === "string" ? parsed.supabaseUrl : "https://example.supabase.co";
  return indexableListings(parsed.listings, parsed.sellers, supabaseUrl, warn);
}

async function persist(rows: readonly IndexableListing[]) {
  if (process.env.VITEST && process.env.EMPOROBOT_LISTING_FIXTURE !== "1") return;
  const file = path.join(process.cwd(), ...PUBLISHED_LISTING_CACHE.split("/"));
  await mkdir(path.dirname(file), { recursive: true });
  const manifest = rows.map((row) => ({ id: row.id, slug: row.slug }));
  await writeFile(file, `${JSON.stringify(manifest)}\n`);
}

function listingUrl(origin: URL) {
  const url = new URL("/rest/v1/listings", origin);
  url.searchParams.set("select", PUBLIC_LISTING_COLUMNS);
  url.searchParams.set("status", "eq.published");
  url.searchParams.set("order", "created_at.desc");
  url.searchParams.set("limit", String(PUBLIC_CATALOG_LIMIT));
  return url;
}

function rpcUrl(origin: URL) {
  return new URL("/rest/v1/rpc/get_public_seller_profiles", origin);
}

async function requestJson(fetchImpl: typeof fetch, url: URL, anonKey: string, extra?: { method?: string; body?: string }) {
  const response = await fetchImpl(url, {
    method: extra?.method ?? "GET",
    cache: "no-store",
    headers: {
      apikey: anonKey,
      authorization: `Bearer ${anonKey}`,
      accept: "application/json",
      ...(extra?.body ? { "content-type": "application/json" } : {}),
    },
    body: extra?.body,
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(String(response.status));
  return response.json() as Promise<unknown>;
}

function sellerIdOf(row: unknown) {
  if (!row || typeof row !== "object") return "";
  const id = (row as { seller_id?: unknown }).seller_id;
  return typeof id === "string" ? id.trim().toLowerCase() : "";
}

function publicOrigin(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}


