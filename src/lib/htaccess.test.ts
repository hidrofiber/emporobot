import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

const htaccess = readFileSync(path.join(process.cwd(), "deploy", "ionos", ".htaccess"), "utf8");

const ENGLISH_TAG = /(^|[,\s])en(-[A-Za-z0-9]+)?(;q=[0-9.]+)?($|[,\s])/i;
const GERMAN_BEFORE_ENGLISH = /(^|[,\s])de(-[A-Za-z0-9]+)?(;q=[0-9.]+)?.*(^|[,\s])en(-[A-Za-z0-9]+)?/i;

function prefersEnglish(header: string) {
  return ENGLISH_TAG.test(header) && !GERMAN_BEFORE_ENGLISH.test(header);
}

test("the language redirect follows the order named in Accept-Language", () => {
  expect(prefersEnglish("en")).toBe(true);
  expect(prefersEnglish("en-US,en;q=0.9,de;q=0.8")).toBe(true);
  expect(prefersEnglish("en,de")).toBe(true);
  expect(prefersEnglish("EN")).toBe(true);
  expect(prefersEnglish("fr-FR,fr;q=0.9,en;q=0.8")).toBe(true);
  expect(prefersEnglish("da, en-GB")).toBe(true);
  expect(prefersEnglish("en;q=0.1,de;q=0.9")).toBe(true);
  expect(prefersEnglish("de")).toBe(false);
  expect(prefersEnglish("de-DE,de;q=0.9,en;q=0.8")).toBe(false);
  expect(prefersEnglish("de,en")).toBe(false);
  expect(prefersEnglish("de;q=0.1,en;q=0.9")).toBe(false);
  expect(prefersEnglish("fr-FR,fr;q=0.9")).toBe(false);
  expect(prefersEnglish("")).toBe(false);
  expect(prefersEnglish("den")).toBe(false);
});

test("the apache file contains those language patterns and the export rules", () => {
  expect(htaccess).toContain(
    String.raw`RewriteCond %{HTTP:Accept-Language} (^|[,\s])en(-[A-Za-z0-9]+)?(;q=[0-9.]+)?($|[,\s]) [NC]`,
  );
  expect(htaccess).toContain(
    String.raw`RewriteCond %{HTTP:Accept-Language} !(^|[,\s])de(-[A-Za-z0-9]+)?(;q=[0-9.]+)?.*(^|[,\s])en(-[A-Za-z0-9]+)? [NC]`,
  );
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
