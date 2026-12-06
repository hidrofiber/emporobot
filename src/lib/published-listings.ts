import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { assignListingPaths } from "@/lib/listing-path";
import { PUBLISHED_LISTING_CACHE } from "@/lib/listing-redirects";
import { mapPublicCatalog, PUBLIC_CATALOG_LIMIT, PUBLIC_LISTING_COLUMNS, type LiveListing } from "@/lib/live-catalog";

export type IndexableListing = LiveListing & { slug: string; path: string };

const SAMPLE_ONLY = "Der Build verwendet nur den Beispielkatalog.";

let pending: Promise<IndexableListing[]> | null = null;

export function loadPublishedListings() {
  if (!pending) {
    pending = loadUncached().catch(() => {
      pending = null;
      console.warn(`[emporobot] Veröffentlichte Inserate konnten nicht gelesen werden. ${SAMPLE_ONLY}`);
      return [];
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
  if (!url || !anonKey) {
    warn(`NEXT_PUBLIC_SUPABASE_URL oder NEXT_PUBLIC_SUPABASE_ANON_KEY fehlt. ${SAMPLE_ONLY}`);
    return [];
  }
  if (refusesKey(anonKey)) {
    warn(`Der Supabase-Schlüssel ist keine öffentliche anon- oder Publishable-Kennung. ${SAMPLE_ONLY}`);
    return [];
  }
  const origin = publicOrigin(url);
  if (!origin) {
    warn(`Die Supabase-URL muss https sein und ohne Zugangsdaten in der Adresse. ${SAMPLE_ONLY}`);
    return [];
  }
  const fetchImpl = input.fetchImpl ?? fetch;
  try {
    const listed = await requestJson(fetchImpl, listingUrl(origin), anonKey);
    const records = Array.isArray(listed) ? listed : [];
    const sellerIds = [
      ...new Set(records.map((row) => sellerIdOf(row)).filter((id) => id.length > 0)),
    ].slice(0, PUBLIC_CATALOG_LIMIT);
    const sellers =
      sellerIds.length === 0
        ? []
        : await requestJson(fetchImpl, rpcUrl(origin), anonKey, {
            method: "POST",
            body: JSON.stringify({ seller_ids: sellerIds }),
          });
    return indexableListings(listed, sellers, origin.origin, warn);
  } catch {
    warn(`Veröffentlichte Inserate konnten nicht gelesen werden. ${SAMPLE_ONLY}`);
    return [];
  }
}

async function loadUncached() {
  try {
    const rows = process.env.EMPOROBOT_LISTING_FIXTURE === "1" ? await readFixture() : await readFromEnv();
    await persist(rows);
    return rows;
  } catch {
    console.warn(`[emporobot] Veröffentlichte Inserate konnten nicht gelesen werden. ${SAMPLE_ONLY}`);
    await persist([]).catch(() => undefined);
    return [];
  }
}

async function readFromEnv() {
  if (process.env.VITEST) return [];
  return readPublishedListings({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  });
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
    cache: "force-cache",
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

function refusesKey(key: string) {
  if (key.startsWith("sb_secret_")) return true;
  const parts = key.split(".");
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as { role?: unknown };
    return payload.role === "service_role";
  } catch {
    return false;
  }
}

