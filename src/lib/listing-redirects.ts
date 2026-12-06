/**
 * Redirects und Slug-Prüfung ohne Pfad-Alias, damit das IONOS-Buildskript
 * die Datei direkt laden kann. EXAMPLE_LISTING_ID ist die eine Quelle
 * für indexing.ts und die .htaccess-Regel.
 */
export const EXAMPLE_LISTING_ID = /^d1000000-0000-4000-8000-[0-9a-f]{12}$/;

export const LISTING_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const LISTING_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const LISTING_REDIRECT_START = "# LISTING_UUID_REDIRECTS";
export const LISTING_REDIRECT_END = "# END_LISTING_UUID_REDIRECTS";

/** Manifest, das der Next-Build schreibt und der IONOS-Schritt in die .htaccess setzt. */
export const PUBLISHED_LISTING_CACHE = "node_modules/.cache/emporobot-published-listings.json";

export function isRedirectListing(id: string, slug: string) {
  const normalized = id.trim().toLowerCase();
  return LISTING_UUID.test(normalized) && LISTING_SLUG.test(slug) && !EXAMPLE_LISTING_ID.test(normalized);
}

/** 301 von der UUID-Adresse und von ?slug=<uuid> auf die lesbare URL. */
export function listingRedirectRules(entries: readonly { id: string; slug: string }[]) {
  const rules: string[] = [];
  const sorted = [...entries].sort((left, right) => left.id.localeCompare(right.id));
  for (const entry of sorted) {
    const id = entry.id.trim().toLowerCase();
    const slug = entry.slug;
    if (!isRedirectListing(id, slug)) continue;
    rules.push(`RewriteRule ^(de|en)/angebot/${id}/?$ /$1/angebot/${slug}/ [R=301,L,QSD]`);
    rules.push(`RewriteCond %{QUERY_STRING} (^|&)slug=${id}(&|$)`);
    rules.push(`RewriteRule ^(de|en)/angebot/?$ /$1/angebot/${slug}/ [R=301,L,QSD]`);
  }
  return rules;
}

export function applyListingRedirects(source: string, rules: readonly string[]) {
  const start = source.indexOf(LISTING_REDIRECT_START);
  const end = source.indexOf(LISTING_REDIRECT_END);
  if (start < 0 || end < start) {
    throw new Error("deploy/ionos/.htaccess is missing the listing redirect markers");
  }
  const block = rules.length === 0 ? "\n" : `\n${rules.join("\n")}\n`;
  return `${source.slice(0, start + LISTING_REDIRECT_START.length)}${block}${source.slice(end)}`;
}

/** Inline-Skript für die Live-Shell. Läuft ohne React, sobald das HTML da ist. */
export function listingRedirectScript(entries: readonly { id: string; slug: string }[], basePath: string) {
  const safe = entries
    .map((entry) => ({ id: entry.id.trim().toLowerCase(), slug: entry.slug }))
    .filter((entry) => isRedirectListing(entry.id, entry.slug))
    .sort((left, right) => left.id.localeCompare(right.id));
  if (safe.length === 0) return "";
  const payload = JSON.stringify(safe).replace(/</g, "\\u003c");
  const base = JSON.stringify(basePath || "");
  return `(()=>{try{var entries=${payload};var base=${base};var path=location.pathname.replace(/\\/+$/,"");var query="";try{query=new URLSearchParams(location.search).get("slug")||""}catch(e){query=""}var segment="";var matched=path.match(/\\/angebot\\/([^/]+)$/);if(matched){try{segment=decodeURIComponent(matched[1])}catch(e){segment=matched[1]}}var uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;var id=uuid.test(query.toLowerCase())?query.toLowerCase():uuid.test(segment.toLowerCase())?segment.toLowerCase():"";if(!id)return;var slug="";for(var i=0;i<entries.length;i++)if(entries[i].id===id)slug=entries[i].slug;if(!slug||path.endsWith("/angebot/"+slug))return;var localeMatch=path.match(/\\/(de|en)(?=\\/|$)/);var locale=localeMatch?localeMatch[1]:"de";location.replace(base+"/"+locale+"/angebot/"+slug+"/")}catch(e){}})();`;
}
