# Deploy auf IONOS (emporobot.com)

Statischer Export für die Domain. GitHub Pages bleibt unverändert und läuft weiter über `.github/workflows/pages.yml` mit dem Pfad `/emporobot`. Diese Anleitung enthält keine Zugangsdaten, keine Hostnamen und keine Passwörter.

## Bauen

```bash
npm ci
```

Die Anschrift in `content/legal/` ist Hidro Youssef, Waldburgstr. 32, 53177 Bonn, Deutschland. `npm run build:ionos` prüft den sichtbaren Text von `content/legal/*.md` und bricht ab, solange dort noch Platzhalter in eckigen Klammern stehen. HTML-Kommentare zählen nicht. Die Liste steht in der Ausgabe von:

```bash
npm run check:legal-placeholders
```

Wenn die Liste leer ist:

```bash
npm run build:ionos
```

Das schreibt den Export nach `out/`, mit leerem `basePath`, Site-URL `https://emporobot.com`, der Prüfung der gebauten Rechtsseiten und der Datei `.htaccess`. Veröffentlichte Inserate werden nur gelesen, wenn `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_ANON_KEY` gesetzt sind. Der Schlüssel muss ein anon-JWT (`role` `anon`) oder ein `sb_publishable_`-Schlüssel sein. Jeder andere Schlüssel, auch `service_role` und `sb_secret_`, bricht den Build ab, bevor Next startet. Fehlen beide Variablen, bleibt der Export beim Beispielkatalog. Ist die Umgebung gesetzt und die Datenbank nicht erreichbar oder antwortet sie mit einem Fehler, endet der Build mit einem Fehlercode. Ein solcher Export darf nicht hochgeladen werden. Ein Probe-Export, der die Platzhalter-Prüfung auslässt:

```bash
CHECK_LEGAL_PLACEHOLDERS=0 npm run build:ionos
```

Für die Veröffentlichung die Prüfung anlassen.

## Hochladen

1. Im Webspace-Verzeichnis der Domain die alten Dateien entfernen.
2. Den **Inhalt** von `out/` per SFTP hochladen, einschließlich der versteckten Datei `.htaccess`. Nicht den Ordner `out` selbst als zusätzliches Verzeichnis ablegen.
3. Nichts aus diesem Repo an Zugangsdaten ins Webspace-Verzeichnis legen.

## Prüfliste

Gegen die eigene Domain, nach dem Upload:

- `http://` leitet auf `https://` (301).
- `www.emporobot.com` leitet auf `https://emporobot.com` (301).
- `/` leitet nach `Accept-Language` auf `/de/` oder `/en/` (302). Deutsch nur, wenn der Browser Deutsch vor Englisch nennt. Alle anderen Sprachen und ein fehlender Header gehen nach Englisch.
- `/de/` und `/en/` laden.
- `/de/agb` wird zu `/de/agb/`.
- Eine unbekannte Adresse zeigt die eigene 404-Seite.
- `/de/impressum/`, `/de/datenschutz/`, `/de/agb/` und die englischen Fassungen sind erreichbar, ohne Entwurfshinweis, und indexierbar.
- `/de/kontakt/` und `/en/kontakt/` öffnen das Formular. Absenden startet nur das eigene E-Mail-Programm an `support@emporobot.com`.
