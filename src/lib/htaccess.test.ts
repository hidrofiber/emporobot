import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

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
  expect(htaccess).toContain("RewriteCond %{REQUEST_URI} ^/(de|en)/angebot/[^/]+/$");
  expect(htaccess).toContain("RewriteCond %{DOCUMENT_ROOT}%{REQUEST_URI}index.html !-f");
  expect(htaccess).toContain("RewriteRule ^(de|en)/angebot/[^/]+/$ /$1/angebot/index.html [L]");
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
  expect(htaccess).toContain('"%{REQUEST_URI} =~ m#^/admin(/|$)# || %{REQUEST_URI} =~ m#^/[^/]+/admin(/|$)#"');
});
