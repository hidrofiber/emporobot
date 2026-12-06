import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { CATEGORY_ORDER } from "@/lib/catalog";
import { PRIVATE_PREFIXES } from "@/lib/indexing";

const htaccess = readFileSync(path.join(process.cwd(), "deploy", "ionos", ".htaccess"), "utf8");

const GERMAN_TAG = /(^|[,\s])de(-[A-Za-z0-9]+)?(;q=[0-9.]+)?($|[,\s])/i;
const ENGLISH_BEFORE_GERMAN = /(^|[,\s])en(-[A-Za-z0-9]+)?(;q=[0-9.]+)?.*(^|[,\s])de(-[A-Za-z0-9]+)?/i;

/** Named order decides, not q-values. Missing and non-German headers go to English. */
function rootLocale(header: string) {
  const german = GERMAN_TAG.test(header) && !ENGLISH_BEFORE_GERMAN.test(header);
  return german ? "/de/" : "/en/";
}

test("the language redirect sends German to /de/ and everything else to /en/", () => {
  expect(rootLocale("de")).toBe("/de/");
  expect(rootLocale("de-DE")).toBe("/de/");
  expect(rootLocale("de,en")).toBe("/de/");
  expect(rootLocale("de-DE,de;q=0.9,en;q=0.8")).toBe("/de/");
  expect(rootLocale("de;q=0.1,en;q=0.9")).toBe("/de/");
  expect(rootLocale("fr,de;q=0.8")).toBe("/de/");
  expect(rootLocale("DE")).toBe("/de/");

  expect(rootLocale("en")).toBe("/en/");
  expect(rootLocale("en,de")).toBe("/en/");
  expect(rootLocale("en-US")).toBe("/en/");
  expect(rootLocale("en-US,en;q=0.9,de;q=0.8")).toBe("/en/");
  expect(rootLocale("EN")).toBe("/en/");
  expect(rootLocale("en;q=0.1,de;q=0.9")).toBe("/en/");
  expect(rootLocale("fr-FR")).toBe("/en/");
  expect(rootLocale("fr-FR,fr;q=0.9")).toBe("/en/");
  expect(rootLocale("fr-FR,fr;q=0.9,en;q=0.8")).toBe("/en/");
  expect(rootLocale("fr,en;q=0.8")).toBe("/en/");
  expect(rootLocale("ja")).toBe("/en/");
  expect(rootLocale("zh-CN")).toBe("/en/");
  expect(rootLocale("da, en-GB")).toBe("/en/");
  expect(rootLocale("")).toBe("/en/");
  expect(rootLocale("den")).toBe("/en/");
});

test("the apache file contains those language patterns and the export rules", () => {
  expect(htaccess).toContain(
    String.raw`RewriteCond %{HTTP:Accept-Language} (^|[,\s])de(-[A-Za-z0-9]+)?(;q=[0-9.]+)?($|[,\s]) [NC]`,
  );
  expect(htaccess).toContain(
    String.raw`RewriteCond %{HTTP:Accept-Language} !(^|[,\s])en(-[A-Za-z0-9]+)?(;q=[0-9.]+)?.*(^|[,\s])de(-[A-Za-z0-9]+)? [NC]`,
  );
  expect(htaccess).not.toContain("HTTP_USER_AGENT");
  const germanRule = htaccess.indexOf("RewriteRule ^$ /de/ [R=302,L]");
  const englishRule = htaccess.indexOf("RewriteRule ^$ /en/ [R=302,L]");
  expect(germanRule).toBeGreaterThan(-1);
  expect(englishRule).toBeGreaterThan(germanRule);
  expect(htaccess).toContain("RewriteCond %{HTTP_HOST} ^www\\.emporobot\\.com$ [NC]");
  expect(htaccess).toContain("RewriteRule ^ https://emporobot.com%{REQUEST_URI} [R=301,L]");
  expect(htaccess).toContain("RewriteCond %{HTTPS} !=on");
  expect(htaccess).toContain("RewriteCond %{HTTP:X-Forwarded-Proto} !https [NC]");
  expect(htaccess).toContain("RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]");
  expect(htaccess).toContain("RewriteRule ^$ /en/ [R=302,L]");
  expect(htaccess).toContain("RewriteRule ^$ /de/ [R=302,L]");
  expect(htaccess).toContain('Header always set Vary "Accept-Language"');
  expect(htaccess).toContain("DirectoryIndex index.html");
  expect(htaccess).toContain("ErrorDocument 404 /404.html");
  expect(htaccess).toContain("RewriteRule ^(.+[^/])$ /$1/ [R=301,L]");
  expect(htaccess).toContain("RewriteCond %{REQUEST_URI} ^/(de|en)/angebot/[^/]+/?(\\?.*)?$");
  expect(htaccess).toContain("RewriteCond %{REQUEST_FILENAME} !-f");
  expect(htaccess).toContain("RewriteCond %{REQUEST_FILENAME} !-d");
  expect(htaccess).toContain("RewriteCond %{REQUEST_FILENAME}index.html !-f");
  expect(htaccess).toContain("RewriteCond %{REQUEST_FILENAME}/index.html !-f");
  expect(htaccess).toContain("RewriteRule ^(de|en)/angebot/[^/]+/?$ /$1/angebot/index.html [L]");
  expect(htaccess).not.toMatch(/^\s*(RewriteCond|RewriteRule)[^\n]*DOCUMENT_ROOT/m);
  expect(htaccess).toContain('Header set Cache-Control "public, max-age=31536000, immutable"');
  expect(htaccess).toContain('Header always set Cache-Control "no-cache"');
  expect(htaccess).toContain('Header always set X-Content-Type-Options "nosniff"');
  expect(htaccess).toContain('Header always set Referrer-Policy "strict-origin-when-cross-origin"');
  expect(htaccess).toContain('Header always set X-Frame-Options "SAMEORIGIN"');
  expect(htaccess).toContain("# Header always set Strict-Transport-Security");
  expect(htaccess).toContain("kein preload");
  expect(htaccess).not.toMatch(/^\s*Header always set Strict-Transport-Security/m);
  expect(htaccess).not.toMatch(/^\s*Header[^\n]*preload/im);
  expect(htaccess).toContain("<IfModule mod_rewrite.c>");
  expect(htaccess).toContain("<IfModule mod_headers.c>");
  expect(htaccess).toContain('"%{REQUEST_URI} =~ m#^/_next/static/#"');
  expect(htaccess).toContain('Header always set X-Robots-Tag "noindex, nofollow"');
  const block = htaccess.slice(htaccess.indexOf("PRIVATE_PREFIXES"), htaccess.indexOf('X-Robots-Tag "noindex, nofollow"'));
  const rule = block.match(/m#([^#]+)#/)?.[1] ?? "";
  expect(rule).toContain("admin|konto");
  const header = new RegExp(rule);
  for (const prefix of PRIVATE_PREFIXES) {
    expect(header.test(`/de${prefix}/`), prefix).toBe(true);
    expect(header.test(`/en${prefix}`), prefix).toBe(true);
    expect(header.test(`/admin`.replace("/admin", prefix)), prefix).toBe(true);
  }
  for (const url of ["/", "/de/", "/en/", "/de/suche/", "/en/kontakt/", "/de/hilfe/", "/de/impressum/", "/en/agb/"]) {
    expect(header.test(url), url).toBe(false);
  }
  for (const slug of CATEGORY_ORDER) {
    expect(header.test(`/de/kategorie/${slug}/`), slug).toBe(false);
  }
  expect(header.test("/de/angebot/d1000000-0000-4000-8000-000000000001/")).toBe(false);
  expect(header.test("/de/konto/anfragen/")).toBe(true);
  expect(header.test("/kontakt/")).toBe(false);
});

const DOCROOT = "/var/www/emporobot";

/**
 * IONOS resolves %{REQUEST_FILENAME} in two ways for a trailing-slash URL:
 * some Apache builds keep the slash (…/foo/), others strip it (…/foo).
 * A URL without a slash never has one. directoryStat false covers the case
 * where -d misses a real folder and only the index.html checks can save it.
 */
function requestFilename(uriPath: string, keepSlash: boolean) {
  const pathOnly = uriPath.split("?")[0] ?? uriPath;
  if (!keepSlash || !pathOnly.endsWith("/")) return `${DOCROOT}${pathOnly.replace(/\/+$/, "")}`;
  return `${DOCROOT}${pathOnly}`;
}

function relative(abs: string) {
  return abs.slice(DOCROOT.length).replace(/^\/+/, "").replace(/\/{2,}/g, "/");
}

function isFile(files: Set<string>, abs: string) {
  const name = relative(abs);
  return name.length > 0 && !name.endsWith("/") && files.has(name);
}

function isDir(files: Set<string>, abs: string) {
  const name = relative(abs).replace(/\/$/, "");
  if (!name) return true;
  const prefix = `${name}/`;
  for (const file of files) {
    if (file.startsWith(prefix)) return true;
  }
  return false;
}

type Route = "static" | "slash" | "shell";

function routeAngebot(uri: string, files: Set<string>, keepSlash: boolean, directoryStat = true): Route {
  const path = uri.split("?")[0] ?? uri;
  const filename = requestFilename(path, keepSlash);
  const file = isFile(files, filename);
  const dir = directoryStat && isDir(files, filename);

  if (!path.endsWith("/") && !file && !dir) {
    if (isFile(files, `${filename}/index.html`) || isFile(files, `${filename}index.html`)) return "slash";
  }
  if (!path.endsWith("/") && dir) return "slash";

  if (/^\/(de|en)\/angebot\/[^/]+\/?$/.test(path)) {
    const joined = isFile(files, `${filename}index.html`);
    const slashed = isFile(files, `${filename}/index.html`);
    if (!file && !dir && !joined && !slashed) return "shell";
  }
  return "static";
}

test("static offer pages stay put and missing live ids fall through to the shell", () => {
  const files = new Set([
    "de/angebot/sample-id/index.html",
    "en/angebot/sample-id/index.html",
    "de/angebot/index.html",
    "en/angebot/index.html",
    "de/agb/index.html",
  ]);
  const live = "/de/angebot/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const samplePaths = ["/de/angebot/sample-id/", "/de/angebot/sample-id", "/en/angebot/sample-id/", "/en/angebot/sample-id"];

  for (const keepSlash of [true, false]) {
    for (const directoryStat of [true, false]) {
      for (const sample of samplePaths) {
        expect(routeAngebot(sample, files, keepSlash, directoryStat), `${sample} slash=${keepSlash} dir=${directoryStat}`).not.toBe(
          "shell",
        );
      }
      expect(routeAngebot(`${live}/`, files, keepSlash, directoryStat)).toBe("shell");
      expect(routeAngebot(live, files, keepSlash, directoryStat)).toBe("shell");
      expect(routeAngebot("/en/angebot/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/", files, keepSlash, directoryStat)).toBe("shell");
    }
    expect(routeAngebot("/de/agb/", files, keepSlash)).toBe("static");
    expect(routeAngebot("/de/agb", files, keepSlash)).not.toBe("shell");
    expect(routeAngebot("/de/angebot/", files, keepSlash)).toBe("static");
    expect(routeAngebot("/de/angebot/sample-id/index.html", files, keepSlash)).toBe("static");
  }
});
