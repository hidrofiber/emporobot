# Besucher-Beacon und Fehler-Meldung

Dieser Schritt nimmt Seitenaufrufe und Browser-Fehler an. Es gibt keine Admin-Oberfläche. Die Functions `track` und `log-error` liegen unter `supabase/functions/`. Die Kernlogik liegt in `src/lib/analytics/` und läuft in `npm test` ohne Deno. Die Supabase-CLI bündelt die dünnen Einstiege mit esbuild.

Standardmäßig passiert nichts. Der Browser sendet erst, wenn beim Build beide Werte gesetzt sind:

- `NEXT_PUBLIC_ANALYTICS_ENABLED=1`
- `NEXT_PUBLIC_SUPABASE_URL`

Ohne das Flag gibt es keinen Aufruf, keinen `error`-Listener und keinen Unterschied an der Seite. Das Flag bleibt aus, bis der Datenschutz-Text gemergt ist. Vorher nicht aktivieren.

## track

`POST` und `OPTIONS`. Erlaubte Origins: `https://emporobot.com`, `https://www.emporobot.com`, `https://hidrofiber.github.io`. Weitere Origins für die lokale Entwicklung stehen kommasepariert in `ANALYTICS_ALLOWED_ORIGINS`, zum Beispiel `http://127.0.0.1:3847`. Ein `*` wird ignoriert.

Der Body darf höchstens 2048 Byte haben. `event` ist einer der Werte aus `analytics_events`: `pageview`, `search`, `waitlist_view`, `waitlist_submit`, `waitlist_confirmed`, `listing_view`, `listing_create_start`, `listing_published`, `inquiry_submit`, `zero_result_search`. Weitere Felder: `path`, `referrer`, `utm_source`, `utm_medium`, `utm_campaign`, `locale`, `viewport_width`, `search_term`, `result_count`, `tz`. `result_count` gilt nur für `search` und `zero_result_search`. Unbekannte Felder werden abgelehnt.

Ein Bot-User-Agent bekommt `204`. Es wird nichts geschrieben. Ein leerer User-Agent ist kein Bot. `robot` allein auch nicht.

Die IP wird nur im Speicher gelesen, in dieser Reihenfolge: `cf-connecting-ip`, dann `x-real-ip`, dann die erste Adresse in `x-forwarded-for`. Sie wird nicht gespeichert und nicht geloggt. `visitor_hash` ist SHA-256 als Hex von `salt|ip|user-agent`. Den Salt holt `rotate_analytics_salt` mit dem Service-Role-Key. Pro UTC-Tag bleibt er im Speicher der Function.

Land: öffentliche IPv4 wird im Speicher per Binärsuche in der DB-IP-Tabelle nachgesehen. Privat, fehlend, IPv6 oder unbekannt fällt auf die IANA-Zeitzone zurück. `Europe/Berlin` wird `DE`, `Europe/Vienna` wird `AT`, `Europe/Zurich` wird `CH`. Gespeichert wird nur `^[A-Z]{2}$` oder null.

Gerätetyp aus User-Agent, sonst aus der Viewport-Breite: unter 768 px `mobile`, unter 1024 px `tablet`, darüber `desktop`. Ohne beides `unknown`.

`referrer_host` ist nur der Hostname, ohne Pfad und Query. `emporobot.com`, `www.emporobot.com` und `hidrofiber.github.io` werden null.

Geschrieben wird über `record_analytics_event`. Die Datenbankfunktion deckelt auf 300 Ereignisse pro Hash und Tag und filtert Suchbegriffe. Die Function schickt einen Suchbegriff mit `@` gar nicht erst mit.

## log-error

`POST` und `OPTIONS`, gleiche Origins, Body höchstens 2048 Byte. Der Browser darf als `source` nur `web` senden. `level` ist `warn`, `error` oder `fatal`. `message` wird auf 500 Zeichen gekürzt. E-Mail-Adressen werden grob zu `[email]`. Die Zeile enthält keine IP und keine E-Mail.

Höchstens 20 Fehler pro `visitor_hash` und UTC-Tag. Der Zähler liegt im Speicher der Function. `error_log` hat keine Hash-Spalte, und dieser Schritt legt keine Migration an. Ein neuer Isolate fängt wieder bei null an.

Gleicher `fingerprint` am selben UTC-Tag erhöht `count` und setzt `last_seen_at`. Sonst wird eine Zeile eingefügt.

## Browser

`AnalyticsGate` im Site-Layout rendert nichts. Nur bei gesetztem Flag lädt es den Beacon. Ist das Flag beim Build aus, zeigt `next.config.ts` den Import auf eine leere Komponente, damit der Beacon nicht im Export liegt. Der sendet mit `navigator.sendBeacon` und sonst mit `fetch(..., { keepalive: true })` an `/functions/v1/track` und `/functions/v1/log-error`. Kein Cookie, kein `localStorage`, kein `sessionStorage`.

Kein Tracking auf `/admin`, `/de/admin` und `/en/admin`, auch mit `basePath` und Slash am Ende.

Ein `pageview` pro Seitenansicht, auch beim Wechsel der Route. `trackEvent` in `src/lib/analytics/beacon.ts` ist an Suche, Warteliste, Inserat und Kaufanfrage angebunden und bleibt ohne Flag ein No-op. Absprungrate und Verweildauer werden nicht geschätzt. `window.onerror` und `onunhandledrejection` melden höchstens acht verschiedene Fehler pro Seitenlauf, und nur bei aktivem Flag.

## IP-Länder-Tabelle

IP Geolocation by DB-IP (https://db-ip.com), lizenziert unter CC BY 4.0. Die Attribution steht auch in `NOTICE`.

Monat und Umfang stehen in `src/lib/analytics/geo/dbip-country-data.ts`. Die Datei ist die gzip-komprimierte IPv4-Tabelle als Base64, deutlich kleiner als die CSV. IPv6 nutzt die Zeitzone. Die Zeitzonen-Karte kommt aus der IANA-Datenbank (Public Domain). Bei mehreren Ländern gilt das erste, das bevölkerungsreichste.

Aktualisieren, ohne Live-Supabase:

```bash
node --experimental-strip-types scripts/update-dbip-country.ts
```

## Secrets

Nur in der Function-Umgebung, nie im Repo und nie im Browser:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- optional `ANALYTICS_ALLOWED_ORIGINS`

`supabase/config.toml` setzt `verify_jwt = false` für beide Functions, weil `sendBeacon` keine Header setzt. Der Service-Role-Key bleibt serverseitig. Deploy und das Setzen der Secrets macht der Betrieb, nicht dieser Schritt.

## Tests

```bash
npm test
```

Die Tests rufen kein Live-Supabase auf. Sie prüfen Origin, Body-Limit, Bot-Filter, Hash, Land, Referrer, Gerät, den Fehler-Deckel und dass die IP in keinem Schreib-Payload steht. Ohne Flag bleibt der Beacon stumm, auch auf `/admin`, und fasst weder Cookie noch Web-Storage an.
