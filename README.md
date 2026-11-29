# Emporobot

Coming-soon-Seite für emporobot.com, den weltweiten Marktplatz für neue und gebrauchte Roboter. Die Seite ist ein statischer Export und so aufgebaut, dass der spätere Marktplatz in diesem Projekt weiterwachsen kann.

Die Vorschau ist für GitHub Pages gedacht, als Projektseite unter `/emporobot` im öffentlichen Repo `hidrofiber/emporobot`. Es wird hier nichts veröffentlicht: der Workflow in `.github/workflows/pages.yml` läuft erst, wenn der Code in diesem Repo auf `main` liegt.

Sprachen: Deutsch (`/de/`) und Englisch (`/en/`). Die Wurzel `/` ist eine statische Seite. Ein kurzes Skript liest `navigator.languages` und leitet auf die passende Sprache weiter. Ohne JavaScript setzt ein Meta-Refresh auf Deutsch, und beide Sprachen sind als Links erreichbar.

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

## Struktur

```text
messages/                  Texte, je Sprache eine JSON-Datei
src/app/(entry)/           Wurzel „/“ mit Sprach-Weiterleitung
src/app/(site)/[locale]/   Seiten unter /de und /en
src/components/            Startseite
src/components/ui/         UI-Bausteine (shadcn)
src/i18n/                  Locales und next-intl, ohne Middleware
src/lib/locale-preference.ts   Sprachwahl für die Wurzel
src/lib/waitlist/          Validierung und Speicher-Adapter für später
src/styles/tokens.css      Design-Tokens
src/fonts/                 Selbst gehostete Schriften (OFL)
.github/workflows/pages.yml    Build und Deploy nach GitHub Pages
```

`output: 'export'` in `next.config.ts` erzeugt nur statische Dateien. `trailingSlash` legt jede Route als `index.html` ab, damit GitHub Pages `/de` und `/en` ausliefert. Bilder sind `unoptimized`, weil der Export keinen Bild-Server hat.

## Texte ändern

Alle sichtbaren Texte der Sprachseiten stehen in `messages/de.json` und `messages/en.json`. Die Schlüssel müssen in beiden Dateien gleich bleiben; ein Test prüft das. Die Wurzel zeigt beide Sprachen fest, weil sie noch keine Locale hat. Neue Sprache: Locale in `src/i18n/routing.ts` ergänzen, eine weitere JSON-Datei anlegen, die Schrift um die nötigen Zeichen erweitern und den Eintrag in `src/app/(entry)/page.tsx` ergänzen.

## Design-Tokens ändern

`src/styles/tokens.css` ist der Entwurf v0.1: Farben für Dunkel und Hell, Typo, Abstände, Radien, Schatten und Motion. Tailwind liest diese Variablen in `src/app/globals.css`. Namen nicht umbenennen, Werte kann die Designerin dort tauschen.

Schriften: Space Grotesk für Überschriften, IBM Plex Sans für den Text, lokal über `next/font` (`src/lib/fonts.ts`). Kein Google-CDN. Lizenzen liegen unter `src/fonts/`. Die Wortmarke ist `public/logo-wortmarke.svg`.

Animationen sind kurz und werden bei `prefers-reduced-motion: reduce` abgeschaltet.

## Warteliste

Das Formular prüft im Browser E-Mail, Rolle (`kaeufer`, `verkaeufer`, `beides`) und die Pflicht-Einwilligung. Ein unsichtbares Feld `company_url` bleibt als Honeypot. Es geht kein Request raus. Die Danke-Meldung sagt das ausdrücklich.

Validierung und Speicher bleiben für den echten Betrieb im Code:

- `src/lib/waitlist/validate.ts` prüft die Eingabe.
- `WaitlistStore` in `src/lib/waitlist/store.ts` ist der austauschbare Adapter. `file` schreibt nach `.data/waitlist.json`, `memory` hält die Einträge im Prozess. `handle-post.ts` wäre der spätere Server-Einstieg.
- Die Vorschau hängt den Adapter nicht ein. Ein statischer Export kann keine API-Route ausliefern.

## Noch offen

- Impressum und Datenschutz sind absichtlich leer und müssen vor dem Start juristisch gefüllt werden.
- Die Einwilligung speichert noch nichts und auch keine Version des Hinweistextes.
- Die Tokens sind ein Arbeitsstand, bis der Entwurf der UX-Designerin da ist.
- Der Marktplatz selbst (Angebote, Konten, Zahlung) ist noch nicht gebaut.
- GitHub Pages muss im Repo `hidrofiber/emporobot` einmal als Quelle „GitHub Actions“ erlaubt werden. Der Workflow deployt nur bei einem Push auf `main`.
