# Emporobot

Coming-soon-Seite für emporobot.com, den weltweiten Marktplatz für neue und gebrauchte Roboter. Die Seite ist ein statischer Export und so aufgebaut, dass der spätere Marktplatz in diesem Projekt weiterwachsen kann.

Die Vorschau ist für GitHub Pages gedacht, als Projektseite unter `/emporobot` im öffentlichen Repo `hidrofiber/emporobot`. Es wird hier nichts veröffentlicht: der Workflow in `.github/workflows/pages.yml` läuft erst, wenn der Code in diesem Repo auf `main` liegt.

Sprachen: Deutsch (`/de/`) und Englisch (`/en/`). Die Wurzel `/` ist eine statische Seite. Ein kurzes Skript liest `navigator.languages` und leitet auf die erste genannte Sprache weiter, Deutsch oder Englisch. Steht keine der beiden darin, geht es nach Englisch. Ohne JavaScript setzt ein Meta-Refresh auf Englisch, und beide Sprachen sind als Links erreichbar.

## Start

```bash
npm install
npm run dev
```

Lokal, ohne Pfadpräfix: [http://127.0.0.1:3847](http://127.0.0.1:3847).

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

`npm run build` schreibt den statischen Export nach `out/`. Für die Projektseite:

```bash
NEXT_PUBLIC_BASE_PATH=/emporobot \
NEXT_PUBLIC_ASSET_PREFIX=/emporobot \
NEXT_PUBLIC_SITE_URL=https://hidrofiber.github.io/emporobot \
npm run build
```

Dieselben Variablen setzt der Workflow. Leer oder weggelassen bleibt der Präfix leer, dann passen die Pfade zur lokalen Entwicklung. `NEXT_PUBLIC_ASSET_PREFIX` fällt auf den Base-Path zurück, wenn es fehlt. Details stehen in `.env.example`. Es sind keine Geheimnisse nötig.

Für die Domain ohne Pfadpräfix: `npm run build:ionos`. Die Anleitung steht in `docs/deploy-ionos.md`. Kanonische Links zeigen in beiden Builds auf `https://emporobot.com`. GitHub Pages bleibt der Workflow oben.

## Struktur

```text
messages/                  Texte, je Sprache eine JSON-Datei
src/app/(entry)/           Wurzel „/“ mit Sprach-Weiterleitung
src/app/(site)/[locale]/   Seiten unter /de und /en
src/components/            Startseite
src/components/ui/         UI-Bausteine (shadcn)
src/i18n/                  Locales und next-intl, ohne Middleware
src/lib/locale-preference.ts   Sprachwahl für die Wurzel
src/lib/waitlist/          Validierung, Double-Opt-in, standardmäßig aus
src/lib/analytics/         Beacon und Fehler-Meldung, standardmäßig aus
supabase/functions/        Edge Functions track, log-error und Warteliste
src/styles/tokens.css      Design-Tokens
src/fonts/                 Selbst gehostete Schriften (OFL)
db/                        Drizzle-Schema, außerhalb des Next-Exports
db/seed/                   Beispielkatalog, eine Quelle für SQL und Snapshot
src/data/sample-catalog.ts Statischer Snapshot für den Export, erzeugt
public/sample/             SVG-Platzhalter ohne EXIF, erzeugt
supabase/migrations/       SQL-Migrationen für Supabase und PGlite
supabase/seed.sql          Beispielkatalog für die lokale Supabase-CLI, erzeugt
supabase/config.toml       Lokale Supabase-CLI, ohne Zugangsdaten
.github/workflows/pages.yml    Build und Deploy nach GitHub Pages
```

`output: 'export'` in `next.config.ts` erzeugt nur statische Dateien. `trailingSlash` legt jede Route als `index.html` ab, damit GitHub Pages `/de` und `/en` ausliefert. Bilder sind `unoptimized`, weil der Export keinen Bild-Server hat.

## Texte ändern

Alle sichtbaren Texte der Sprachseiten stehen in `messages/de.json` und `messages/en.json`. Die Schlüssel müssen in beiden Dateien gleich bleiben; ein Test prüft das. Die Wurzel zeigt beide Sprachen fest, weil sie noch keine Locale hat. Neue Sprache: Locale in `src/i18n/routing.ts` ergänzen, eine weitere JSON-Datei anlegen, die Schrift um die nötigen Zeichen erweitern und den Eintrag in `src/app/(entry)/page.tsx` ergänzen.

## Design-Tokens ändern

`src/styles/tokens.css` ist Neon-Lime Lab: Farben für Dunkel und Hell, Typo, Abstände, Radien, Schatten und Motion. Die Variablennamen aus v0.2 bleiben, neue Tokens sind nur ergänzt. Tailwind liest sie in `src/app/globals.css`. Namen nicht umbenennen.

Schriften: Unbounded für große Überschriften, Manrope für Text und UI, Geist Mono für Messwerte, lokal über `next/font` (`src/lib/fonts.ts`). Kein Google-CDN. Die OFL-Lizenzen liegen unter `src/fonts/`. Die Wortmarke Naht liegt als Lockup unter `public/brand/` (dunkel und hell). Favicon und App-Icons kommen aus `src/app/`; es gibt absichtlich kein `icon.svg`.

Darstellung: System, Dunkel oder Hell. Die Wahl steht nur in `localStorage` (`emporobot-theme`). Ohne Wahl folgt die Seite `prefers-color-scheme`.

Animationen sind kurz und werden bei `prefers-reduced-motion: reduce` abgeschaltet.

## Datenmodell

Das Postgres-Schema ist auf Supabase ausgerichtet, Region des späteren Cloud-Projekts: Frankfurt (eu-central-1). Es gibt hier kein Cloud-Projekt, keine Schlüssel und keine Verbindung. Der statische Export bleibt davon frei: `src/` importiert weder `db/` noch `drizzle-orm`.

Drizzle beschreibt die Tabellen in `db/schema.ts`. `npm run db:generate` schreibt daraus SQL nach `supabase/migrations/`. Policies, Grants und der Seed der Stammdaten liegen als eigene SQL-Dateien daneben und gehören nicht in den Drizzle-Lauf. Eingespielt wird mit `supabase start` oder `psql`, nicht mit `drizzle-kit migrate`. Eine direkte Drizzle-Verbindung läuft als Tabellenbesitzer und umgeht RLS. Drizzle bleibt deshalb bei Schema, Migrationen und späteren Server-Jobs. Abfragen eines angemeldeten Nutzers laufen später über supabase-js, mit der Rolle `anon` oder `authenticated`.

Lokal mit der Supabase-CLI und Docker:

```bash
supabase start
```

Die CLI liest `supabase/config.toml` (`project_id` ist `emporobot`) und spielt die Dateien in `supabase/migrations/` ein.

Ohne die CLI, nur mit Docker-Postgres. Das Passwort gilt nur für diesen lokalen Container:

```bash
docker run --rm --name emporobot-db \
  -e POSTGRES_PASSWORD=postgres \
  -p 54322:5432 \
  postgres:17
```

Danach die SQL-Dateien in `supabase/migrations/` in Namensreihenfolge mit `psql` einspielen. Die Migration legt im Schema `auth` nichts an. `auth.users` und `auth.uid()` bringt Supabase mit. Auf einem nackten Docker-Postgres zuerst `db/pglite-shim.sql` einspielen, danach die Migrationen. Die Rollen `anon` und `authenticated` legt die Migration nur an, wenn sie fehlen.

Die Tests brauchen weder Docker noch Supabase. Sie laufen auf PGlite:

```bash
npm run db:test
```

`npm test` führt sie mit aus. PGlite bekommt vorher den Shim `db/pglite-shim.sql`: Schema `auth`, Tabelle `auth.users`, `auth.uid()` aus `request.jwt.claim.sub` und ersatzweise `sub` in `request.jwt.claims`, `auth.jwt()` aus `request.jwt.claims` (darin auch `aal`, falls der Test es setzt), dazu die Rollen `anon` und `authenticated`.

Tabellen: `profiles`, `categories`, `condition_levels`, `listings`, `listing_media`, `purchase_requests`, `fx_rates`, `app_roles`, `user_roles`, `admin_audit_log`, `error_log`, `analytics_salt`, `analytics_events`, `analytics_daily`, `analytics_funnel_daily`, `waitlist`. Nachrichten kommen später. Die Migration legt die fünf Kategorien der Startseite und die fünf Zustandsstufen an. `fee_bps` ist in dieser Phase fest 0, `payment_mode` nur `off_platform`. Rollen und `is_admin()` mit `aal2` stehen in `docs/admin-roles.md`. Audit-Log und Fehler-Log stehen in `docs/admin-audit-error.md`. Besucher-Analyse steht in `docs/admin-analytics.md`. Beacon und Fehler-Meldung stehen in `docs/admin-tracking.md` und bleiben aus, bis `NEXT_PUBLIC_ANALYTICS_ENABLED=1` beim Build gesetzt ist. Die Warteliste mit Double-Opt-in steht in `docs/admin-waitlist-doi.md` und bleibt aus, bis `NEXT_PUBLIC_WAITLIST_DOI_ENABLED=1` beim Build gesetzt ist.

## Beispielkatalog

Die Demodaten haben eine Quelle: `db/seed/catalog.ts`. Daraus entstehen drei Ausgaben:

```bash
npm run seed:generate
```

- `supabase/seed.sql` für die lokale Supabase-CLI (`supabase db reset`) und für die PGlite-Tests. Der Lauf ist idempotent: ein zweites Mal ändert keine Zeile. Die fünf Kategorie-IDs setzt eine Migration; der Seed schreibt sie nicht um und verweist in den Inseraten nur darauf. Profile hängen an festen Demo-Konten in `auth.users`, ohne Passwort.
- `src/data/sample-catalog.ts` für den statischen Export. Die Seite `/de/beispiele` und `/en/beispiele` liest nur diese Datei, nicht die Datenbank.
- `public/sample/*.svg` als gezeichnete Platzhalter. Keine Fotos, kein EXIF.

Namen, Städte und Preise sind erfunden. Die Wechselkurse sind feste Beispielwerte vom 15.01.2026 mit `source = example`. Das sind keine EZB-Kurse; die spätere EZB-Anbindung ersetzt sie. Auf der Katalogseite steht der Hinweis „Beispieldaten“ / „Sample data“. Entwürfe, pausierte und versteckte Inserate liegen nur in der Datenbank. Die Seite zeigt, was die Rolle `anon` sehen darf: veröffentlichte Inserate.

`service_role` bekommt in `20261129211000_rls_followup.sql` ausdrücklich alle Rechte auf `public`, wenn die Rolle existiert. Die frühere Migration nimmt nur `anon` und `authenticated` die Defaults. Was Supabase der Service-Rolle beim Anlegen der Tabellen mitgegeben hat, wäre danach nur noch Zufall. Ohne die Rolle, etwa auf nacktem Docker-Postgres, überspringt die Migration diese Grants. Neue Funktionen brauchen ein ausdrückliches `grant execute`. Die Default-Privilegien entziehen `PUBLIC` das Execute, sonst wäre jede neue Funktion für alle ausführbar. `hidden` ist Moderation: ein Verkäufer setzt es nicht und holt ein verstecktes Inserat auch nicht zurück. Pausieren geht über `paused`, hin und her mit `published`. Privilegiert sind Admin mit Sitzung `aal2` und jede Datenbankrolle außer `anon` und `authenticated`. Die Datenbankrolle `service_role` fällt darunter und umgeht RLS zusätzlich. Ein JWT-Claim `role=service_role` gilt nicht als Privileg, weil er bei direktem SQL-Zugriff gefälscht werden kann. `anon` oder `authenticated` ohne Nutzer-ID gelten nicht als privilegiert. Ein Verkäufer darf ein verkauftes Inserat wieder auf `published` setzen. Wechselt der Speicherpfad eines Bildes, setzt der Trigger `exif_stripped` wieder auf falsch, außer Admin oder Service-Rolle setzen es in derselben Änderung.

## Warteliste

Das Formular bleibt aus, solange `NEXT_PUBLIC_WAITLIST_DOI_ENABLED` nicht genau `1` ist oder `NEXT_PUBLIC_SUPABASE_URL` fehlt. Dann steht dort: „Die Warteliste ist noch nicht verfügbar. Es werden keine Daten gespeichert.“ Der Knopf ist deaktiviert. Es geht kein Request raus.

Ist das Flag an, prüft das Formular im Browser E-Mail und die Pflicht-Einwilligung und ruft die Edge Function `waitlist-signup` auf. Es schreibt nicht mehr direkt in `waitlist`. Ein unsichtbares Feld `company_url` bleibt als Honeypot. Gespeichert werden E-Mail, Sprache und der Hash der Einwilligung, erst nach dem Versand der Bestätigungsmail. Der Klartext der Tokens bleibt außerhalb der Datenbank. Details, SMTP und die Flags stehen in `docs/admin-waitlist-doi.md`. Erst einschalten, wenn der Datenschutz-Text gemergt ist und `support@emporobot.com` erreichbar ist.

- `src/lib/waitlist/validate.ts` prüft die Eingabe im Formular.
- `src/lib/waitlist/consent.ts` hält die Fassung der Einwilligung.
- `WaitlistStore` in `src/lib/waitlist/store.ts` bleibt der alte Datei-Adapter und hängt nicht am Formular.

## Noch offen

- Impressum und Datenschutz sind absichtlich leer und müssen vor dem Start juristisch gefüllt werden.
- Die Warteliste speichert die Einwilligung erst, wenn Double-Opt-in bewusst eingeschaltet ist. Bis dahin bleibt das Formular aus. Siehe `docs/admin-waitlist-doi.md`.
- Die Tokens sind ein Arbeitsstand, bis der Entwurf der UX-Designerin da ist.
- Der Marktplatz in der Oberfläche (Suche, Inserat, Konto) ist noch nicht gebaut. Der Beispielkatalog ist eine einfache Vorschau, Auth und Storage sind nicht angebunden.
- Eine Kaufanfrage startet als `pending`, mit `buyer_id` des angemeldeten Kontos, und nicht auf dem eigenen Inserat. Den Status ändern in dieser Phase nur Admins.
- Die Profilrolle ändert ein angemeldetes Konto nicht, auch nicht am eigenen Profil. Admin-Rechte brauchen `aal2` und eine Rolle `owner` oder `admin` in `user_roles` (Übergang: `profiles.role = admin`). Den Owner setzt das Dashboard, nicht die Migration. Siehe `docs/admin-roles.md`.
- GitHub Pages muss im Repo `hidrofiber/emporobot` einmal als Quelle „GitHub Actions“ erlaubt werden. Der Workflow deployt nur bei einem Push auf `main`.
